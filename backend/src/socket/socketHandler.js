import { Message } from '../models/Message.js';
import { ChatRoom } from '../models/ChatRoom.js';
import { User } from '../models/User.js';
import {
  saveChatToCloudflare,
  saveDirectMessageToCloudflare
} from '../services/cloudflareService.js';

const onlineUsers = new Map(); // userId string -> Set of socket.id strings

export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    // Student_Libary 1-to-1 direct messaging socket events
    socket.on('join', (userId) => {
      socket.userId = userId;
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId).add(socket.id);
      io.emit('onlineUsers', Array.from(onlineUsers.keys()));
    });

    socket.on('sendMessage', async (data) => {
      const { senderId, receiverId, content, conversationId } = data;
      try {
        const sender = await User.findById(senderId);
        const msgDoc = await Message.create({
          chatId: conversationId,
          conversationId,
          senderId,
          senderName: sender?.displayName || sender?.name || 'User',
          content,
          mediaType: 'text',
          status: 'sent'
        });

        const formatted = {
          id: msgDoc._id.toString(),
          sender: { _id: senderId, name: msgDoc.senderName, avatar: sender?.avatar || '' },
          senderId,
          receiverId,
          content,
          conversationId,
          createdAt: msgDoc.createdAt
        };

        // Sync to Cloudflare R2 messages/{conversationId}.json
        saveDirectMessageToCloudflare(conversationId, formatted);

        // Emit to receiver sockets
        const receiverSockets = onlineUsers.get(receiverId);
        if (receiverSockets) {
          receiverSockets.forEach((sid) => {
            io.to(sid).emit('newMessage', formatted);
          });
        }

        // Emit to sender sockets
        const senderSockets = onlineUsers.get(senderId);
        if (senderSockets) {
          senderSockets.forEach((sid) => {
            io.to(sid).emit('messageSent', formatted);
          });
        } else {
          socket.emit('messageSent', formatted);
        }
      } catch (err) {
        socket.emit('error', err.message);
      }
    });

    // Chatter room messaging socket events
    socket.on('join_room', (chatId) => {
      socket.join(chatId);
    });

    socket.on('leave_room', (chatId) => {
      socket.leave(chatId);
    });

    socket.on('send_message', async (payload) => {
      try {
        if (payload.chatId && payload.senderId) {
          // 1. Save to MongoDB collection
          const newDoc = await Message.create({
            chatId: payload.chatId,
            senderId: payload.senderId,
            senderName: payload.senderName || 'Anonymous',
            content: payload.text || payload.content || '',
            mediaType: payload.mediaType || (payload.fileTransfer ? 'file' : 'text'),
            mediaUrl: payload.mediaUrl || '',
            fileMeta: payload.fileMeta || (payload.fileTransfer ? {
              fileName: payload.fileTransfer.title,
              fileSizeLabel: payload.fileTransfer.sizeLabel,
              sha256: payload.fileTransfer.sha256
            } : {}),
            replyTo: payload.replyTo || null,
            selfDestructSec: payload.selfDestruct || 0,
            reactions: payload.reactions || {}
          }).catch((err) => {
            console.warn('[Chatter Socket] Message save warning:', err.message);
            return null;
          });

          if (newDoc) {
            payload.dbId = newDoc._id.toString();
          }

          // 2. Update ChatRoom snippet
          await ChatRoom.findByIdAndUpdate(payload.chatId, {
            lastMessage: {
              content: payload.text || (payload.mediaType === 'image' ? '📷 Photo' : payload.mediaType === 'video' ? '🎥 Video' : '📎 Attachment'),
              senderName: payload.senderName || 'User',
              mediaType: payload.mediaType || 'text',
              timestamp: new Date()
            }
          }).catch(() => null);

          // 3. Asynchronously sync chat data to Cloudflare R2
          setTimeout(async () => {
            try {
              const recent = await Message.find({ chatId: payload.chatId }).sort({ createdAt: 1 }).limit(50);
              await saveChatToCloudflare(payload.chatId, recent);
            } catch (_cfErr) {}
          }, 500);
        }
      } catch (err) {
        console.warn('[Chatter Socket] Error processing message:', err.message);
      }

      // Broadcast to room
      io.to(payload.chatId).emit('receive_message', payload);
    });

    socket.on('typing', ({ chatId, user, isTyping }) => {
      socket.to(chatId).emit('user_typing', { chatId, user, isTyping });
    });

    socket.on('message_reaction', async ({ chatId, messageId, emoji }) => {
      try {
        const msg = await Message.findById(messageId);
        if (msg) {
          const current = msg.reactions.get(emoji) || 0;
          msg.reactions.set(emoji, current + 1);
          await msg.save();
        }
      } catch (_e) {}
      io.to(chatId).emit('message_reaction_updated', { messageId, emoji });
    });

    socket.on('webrtc_signal', ({ targetRoom, signalData }) => {
      socket.to(targetRoom).emit('webrtc_signal', signalData);
    });

    socket.on('p2p_file_chunk', ({ chatId, chunkMeta }) => {
      socket.to(chatId).emit('p2p_file_chunk_progress', chunkMeta);
    });

    socket.on('disconnect', () => {
      if (socket.userId) {
        const userSockets = onlineUsers.get(socket.userId);
        if (userSockets) {
          userSockets.delete(socket.id);
          if (userSockets.size === 0) {
            onlineUsers.delete(socket.userId);
          }
        }
        io.emit('onlineUsers', Array.from(onlineUsers.keys()));
      }
    });
  });
}
