import { ChatRoom } from '../models/ChatRoom.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { saveChatToCloudflare } from '../services/cloudflareService.js';

// Seed initial rooms in MongoDB if database is empty
async function ensureDefaultRooms() {
  try {
    const count = await ChatRoom.countDocuments();
    if (count === 0) {
      await ChatRoom.create([
        {
          name: 'General Chatter',
          isGroup: true,
          members: ['system'],
          description: 'Official Telegram channel for updates, photos, and video sharing.',
          lastMessage: {
            content: 'Welcome to Chatter! Real-time messaging with MongoDB and Cloudflare R2.',
            senderName: 'Chatter Bot',
            mediaType: 'text',
            timestamp: new Date()
          }
        },
        {
          name: 'Media & 4K Stream',
          isGroup: true,
          members: ['system'],
          description: 'Exchange compressed photos, videos, and files stored on Cloudflare R2.',
          lastMessage: {
            content: 'Photos & Videos uploaded here are compressed and stored in Cloudflare R2 student-lib/chatter.',
            senderName: 'Chatter Bot',
            mediaType: 'text',
            timestamp: new Date()
          }
        },
        {
          name: 'Saved Messages',
          isGroup: false,
          members: ['system'],
          description: 'Your personal cloud storage for photos, videos, and notes.',
          lastMessage: {
            content: 'Forward media here or save notes for instant access.',
            senderName: 'Saved Messages',
            mediaType: 'text',
            timestamp: new Date()
          }
        }
      ]);
      console.log('[Chatter DB] ✅ Seeded initial rooms in MongoDB');
    }
  } catch (err) {
    console.warn('[Chatter DB] ensureDefaultRooms notice:', err.message);
  }
}

// 1. Get all Chat Rooms
export async function getRooms(_req, res) {
  try {
    await ensureDefaultRooms();
    const rooms = await ChatRoom.find().sort({ updatedAt: -1 });
    res.json(rooms);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 2. Create a new Room or Direct Chat
export async function createRoom(req, res) {
  try {
    const { name, isGroup, members, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Room name is required' });

    const room = await ChatRoom.create({
      name: name.trim(),
      isGroup: isGroup ?? false,
      members: members || [],
      description: description || 'Chatter room',
      lastMessage: {
        content: 'Room created',
        senderName: req.body.creator || 'Admin',
        mediaType: 'text',
        timestamp: new Date()
      }
    });

    res.status(201).json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 3. Get Messages for a Room
export async function getMessages(req, res) {
  try {
    const { chatId } = req.params;
    const messages = await Message.find({ chatId }).sort({ createdAt: 1 }).limit(100);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 4. Send Message (Persists to MongoDB & Syncs to Cloudflare R2)
export async function createMessage(req, res) {
  try {
    const { chatId } = req.params;
    const {
      senderId,
      senderName,
      content,
      mediaType,
      mediaUrl,
      fileMeta,
      replyTo,
      selfDestructSec
    } = req.body;

    const message = await Message.create({
      chatId,
      senderId: senderId || 'anonymous',
      senderName: senderName || 'User',
      content: content || '',
      mediaType: mediaType || 'text',
      mediaUrl: mediaUrl || '',
      fileMeta: fileMeta || {},
      replyTo: replyTo || null,
      selfDestructSec: selfDestructSec || 0,
      reactions: {}
    });

    // Update ChatRoom last message
    await ChatRoom.findByIdAndUpdate(chatId, {
      lastMessage: {
        content: content || (mediaType === 'image' ? '📷 Photo' : mediaType === 'video' ? '🎥 Video' : '📎 Attachment'),
        senderName: senderName || 'User',
        mediaType: mediaType || 'text',
        timestamp: new Date()
      }
    }).catch(() => null);

    // Asynchronously sync to Cloudflare R2
    setTimeout(async () => {
      try {
        const recentMessages = await Message.find({ chatId }).sort({ createdAt: 1 }).limit(50);
        await saveChatToCloudflare(chatId, recentMessages);
      } catch (_e) {}
    }, 200);

    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 5. React to Message
export async function reactToMessage(req, res) {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    const current = msg.reactions.get(emoji) || 0;
    msg.reactions.set(emoji, current + 1);
    await msg.save();
    res.json(msg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
