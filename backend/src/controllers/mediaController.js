import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { uploadMediaToCloudflare } from '../services/cloudflareService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.join(__dirname, '../../uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

export async function uploadMedia(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided' });
    }

    const { filename, originalname, mimetype, size, path: tempPath } = req.file;
    let mediaType = 'file';

    if (mimetype.startsWith('image/')) {
      mediaType = 'image';
    } else if (mimetype.startsWith('video/')) {
      mediaType = 'video';
    }

    const fileBuffer = fs.readFileSync(tempPath);

    // Compress & Upload directly to Cloudflare R2 student-lib/chatter/media/
    const cfResult = await uploadMediaToCloudflare(fileBuffer, originalname, mimetype);

    let finalUrl = `/uploads/${filename}`;
    let storageProvider = 'Local Disk';
    let savings = null;

    if (cfResult && cfResult.url) {
      finalUrl = cfResult.url;
      storageProvider = cfResult.storage;
      savings = cfResult.compressedInfo;
    }

    res.json({
      success: true,
      url: finalUrl,
      fileName: originalname,
      fileSize: cfResult?.size || size,
      fileSizeLabel: ((cfResult?.size || size) / (1024 * 1024)).toFixed(2) + ' MB',
      mimeType: mimetype,
      mediaType,
      storage: storageProvider,
      compressionSavings: savings,
      cloudflareKey: cfResult ? cfResult.key : null
    });
  } catch (err) {
    console.error('[Chatter Media] Upload error:', err);
    res.status(500).json({ error: err.message });
  }
}

export async function uploadBase64(req, res) {
  try {
    const { base64Data, fileName, mimeType } = req.body;
    if (!base64Data) {
      return res.status(400).json({ error: 'base64Data is required' });
    }

    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    const resolvedMime = matches ? matches[1] : (mimeType || 'image/jpeg');
    const rawData = matches ? matches[2] : base64Data;
    const buffer = Buffer.from(rawData, 'base64');

    const ext = resolvedMime.includes('video') ? '.mp4' : resolvedMime.includes('png') ? '.png' : '.jpg';
    const filename = `media_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`;
    const filePath = path.join(uploadDir, filename);
    fs.writeFileSync(filePath, buffer);

    const mediaType = resolvedMime.startsWith('video/') ? 'video' : 'image';

    // Upload & compress to Cloudflare R2
    const cfResult = await uploadMediaToCloudflare(buffer, fileName || filename, resolvedMime);

    let finalUrl = `/uploads/${filename}`;
    let storageProvider = 'Local Disk';
    if (cfResult && cfResult.url) {
      finalUrl = cfResult.url;
      storageProvider = cfResult.storage;
    }

    res.json({
      success: true,
      url: finalUrl,
      fileName: fileName || filename,
      fileSize: cfResult?.size || buffer.length,
      fileSizeLabel: ((cfResult?.size || buffer.length) / (1024 * 1024)).toFixed(2) + ' MB',
      mimeType: resolvedMime,
      mediaType,
      storage: storageProvider
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export function chunkInit(req, res) {
  const { fileName, totalSize, totalChunks, sha256 } = req.body;
  res.json({
    uploadId: 'chatter_upl_' + Date.now(),
    fileName,
    totalSize,
    totalChunks,
    sha256,
    status: 'READY_FOR_CHUNKS'
  });
}
