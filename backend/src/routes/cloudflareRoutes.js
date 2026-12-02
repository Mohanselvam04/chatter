import { Router } from 'express';
import {
  checkCloudflareStatus,
  fetchChatFromCloudflare,
  saveChatToCloudflare,
  getMediaFromCloudflare
} from '../services/cloudflareService.js';
import { Message } from '../models/Message.js';

const router = Router();

// 1. Cloudflare Connection Status
router.get('/status', async (_req, res) => {
  try {
    const status = await checkCloudflareStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Fetch Chat History & Data from Cloudflare R2
router.get('/chats/:chatId', async (req, res) => {
  try {
    const { chatId } = req.params;
    let data = await fetchChatFromCloudflare(chatId);

    if (!data) {
      const messages = await Message.find({ chatId }).sort({ createdAt: 1 });
      await saveChatToCloudflare(chatId, messages);
      data = {
        chatId,
        source: 'Synced from MongoDB to Cloudflare R2 (student-lib/chatter)',
        syncedAt: new Date().toISOString(),
        count: messages.length,
        messages
      };
    } else {
      data.source = 'Fetched from Cloudflare R2 (student-lib/chatter)';
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Explicitly Sync & Compress Chat Data to Cloudflare R2
router.post('/chats/:chatId/sync', async (req, res) => {
  try {
    const { chatId } = req.params;
    const messages = await Message.find({ chatId }).sort({ createdAt: 1 });
    const success = await saveChatToCloudflare(chatId, messages);

    res.json({
      success,
      chatId,
      syncedCount: messages.length,
      storage: 'Cloudflare R2 (student-lib/chatter)',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Stream Media from Cloudflare R2 with HTTP 206 Partial Content support for videos
router.get('/media/*', async (req, res) => {
  try {
    const key = req.params[0];
    if (!key) return res.status(400).send('Media key required');

    const range = req.headers.range;
    const s3Object = await getMediaFromCloudflare(key, range);
    if (!s3Object || !s3Object.Body) {
      return res.status(404).send('Media not found in Cloudflare R2');
    }

    if (s3Object.ContentType) {
      res.setHeader('Content-Type', s3Object.ContentType);
    }
    if (s3Object.ContentLength) {
      res.setHeader('Content-Length', s3Object.ContentLength);
    }
    res.setHeader('Accept-Ranges', 'bytes');

    if (s3Object.ContentRange) {
      res.setHeader('Content-Range', s3Object.ContentRange);
      res.status(206);
    }

    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    s3Object.Body.pipe(res);
  } catch (err) {
    res.status(500).send('Error streaming from Cloudflare: ' + err.message);
  }
});

export default router;
