import { ChatRoom } from '../models/ChatRoom.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { saveChatToCloudflare } from '../services/cloudflareService.js';

// 1. Get Chat Rooms for User (Real dynamic conversations only)
export async function getRooms(req, res) {
  try {
    const username = (req.query.username || req.user?.username || '').trim().toLowerCase();
    const filter = username
      ? { members: username }
      : {};

    const rooms = await ChatRoom.find(filter).sort({ updatedAt: -1 });
    res.json(rooms);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 2. Search Real Registered Users in MongoDB Chatter User_details collection
export async function searchUsers(req, res) {
  try {
    const q = (req.query.q || '').trim();
    const currentUsername = (req.query.currentUsername || req.user?.username || '').trim().toLowerCase();

    const queryFilter = {
      isEmailVerified: { $ne: false } // Only verified active users
    };

    if (currentUsername) {
      queryFilter.username = { $ne: currentUsername };
    }

    if (q) {
      queryFilter.$or = [
        { username: { $regex: q, $options: 'i' } },
        { displayName: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ];
    }

    const users = await User.find(
      queryFilter,
      'username email displayName name avatar avatarColor bio status lastSeen'
    ).limit(30);

    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 3. Get or Create 1-on-1 Direct Chat between Two Real Users
export async function getOrCreateDirectChat(req, res) {
  try {
    const { targetUsername, currentUsername: bodyUser } = req.body;
    const currentUsername = (req.user?.username || bodyUser || '').trim().toLowerCase();
    const cleanTarget = (targetUsername || '').trim().toLowerCase();

    if (!cleanTarget || !currentUsername) {
      return res.status(400).json({ error: 'Both currentUsername and targetUsername are required' });
    }

    if (cleanTarget === currentUsername) {
      return res.status(400).json({ error: 'Cannot create a direct conversation with yourself' });
    }

    // 1. Check if direct chat already exists
    let room = await ChatRoom.findOne({
      isGroup: false,
      members: { $all: [currentUsername, cleanTarget], $size: 2 }
    });

    if (room) {
      return res.json(room);
    }

    // 2. Fetch target user from MongoDB User_details
    const targetUser = await User.findOne({ username: cleanTarget });
    if (!targetUser) {
      return res.status(404).json({ error: `User "${cleanTarget}" not found in Chatter database` });
    }

    // 3. Create fresh direct 1-to-1 room
    room = await ChatRoom.create({
      name: targetUser.displayName || targetUser.name || targetUser.username,
      isGroup: false,
      members: [currentUsername, cleanTarget],
      description: `Direct conversation with @${targetUser.username}`,
      avatarColor: targetUser.avatarColor || '#00E5FF',
      lastMessage: {
        content: 'Conversation started',
        senderName: currentUsername,
        mediaType: 'text',
        timestamp: new Date()
      }
    });

    console.log(`[Chatter Chat] Created direct chat room: ${currentUsername} <-> ${cleanTarget} (${room._id})`);
    res.status(201).json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 4. Create a new Room or Group
export async function createRoom(req, res) {
  try {
    const { name, isGroup, members, description, avatarColor } = req.body;
    if (!name) return res.status(400).json({ error: 'Room name is required' });

    const room = await ChatRoom.create({
      name: name.trim(),
      isGroup: isGroup ?? false,
      members: members || [],
      description: description || 'Chatter room',
      avatarColor: avatarColor || '#00E5FF',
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

// 5. Get Messages for a Room
export async function getMessages(req, res) {
  try {
    const { chatId } = req.params;
    const messages = await Message.find({ chatId }).sort({ createdAt: 1 }).limit(100);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 6. Send Message (Persists to MongoDB & Syncs to Cloudflare R2)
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
      status: 'delivered',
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

// 7. React to Message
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
