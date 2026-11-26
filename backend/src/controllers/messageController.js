import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import {
  saveDirectMessageToCloudflare,
  getDirectMessagesFromCloudflare
} from '../services/cloudflareService.js';

const getConversationId = (id1, id2) => [id1.toString(), id2.toString()].sort().join('_');

async function findUserById(id) {
  let user = await User.findById(id);
  if (user) return user;
  user = await Admin.findById(id);
  return user;
}

// 1. Get all conversations for current user
export async function getConversations(req, res) {
  try {
    const userId = req.user.id.toString();
    const messages = await Message.find({
      $or: [{ senderId: userId }, { sender: userId }]
    }).sort('-createdAt').limit(100);

    const convMap = new Map();
    for (const msg of messages) {
      const cid = msg.chatId || msg.conversationId;
      if (!cid) continue;
      if (!convMap.has(cid)) {
        convMap.set(cid, {
          conversationId: cid,
          lastMessage: msg,
          unread: 0
        });
      }
    }

    res.json(Array.from(convMap.values()));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// 2. Get messages in a conversation
export async function getMessages(req, res) {
  try {
    const { userId } = req.params;
    const conversationId = getConversationId(req.user.id, userId);

    // 1. Try Cloudflare R2
    const cfMessages = await getDirectMessagesFromCloudflare(conversationId);
    if (cfMessages && cfMessages.length > 0) {
      return res.json(cfMessages);
    }

    // 2. Fallback to MongoDB
    const messages = await Message.find({
      $or: [{ chatId: conversationId }, { conversationId }]
    }).sort('createdAt').limit(100);

    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// 3. Send direct message
export async function sendMessage(req, res) {
  try {
    const { receiverId, content } = req.body;
    if (!receiverId || !content) {
      return res.status(400).json({ message: 'receiverId and content are required' });
    }

    const senderId = req.user.id.toString();
    const conversationId = getConversationId(senderId, receiverId);

    const sender = await findUserById(senderId);
    const receiver = await findUserById(receiverId);

    const message = await Message.create({
      chatId: conversationId,
      conversationId,
      senderId,
      senderName: sender?.displayName || sender?.name || req.user.username || 'User',
      content,
      mediaType: 'text',
      status: 'sent'
    });

    // Save to Cloudflare R2
    await saveDirectMessageToCloudflare(conversationId, {
      id: message._id.toString(),
      senderId,
      senderName: message.senderName,
      receiverId,
      content,
      conversationId,
      createdAt: message.createdAt
    });

    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// 4. Get all users to start conversation
export async function getUsers(req, res) {
  try {
    const users = await User.find(
      { _id: { $ne: req.user.id } },
      'username name displayName email avatar avatarColor role status bio'
    ).limit(50);
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
