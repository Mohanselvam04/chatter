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

    // Chatter user room registration for direct notifications
    socket.on('register_user', (username) => {
      if (username) {
        const clean = String(username).trim().toLowerCase();
        socket.username = clean;
        socket.join(clean);
        console.log(`[Chatter Socket] User joined personal notification channel: @${clean}`);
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
      // 1. Immediate zero-latency delivery to room members (preserve clientMsgId to avoid duplicates)
      const outboundPayload = {
        ...payload,
        createdAt: payload.createdAt || new Date().toISOString()
      };
      io.to(payload.chatId).emit('receive_message', outboundPayload);

      // 2. Deliver instant WhatsApp-style notification to recipient
      if (payload.chatId) {
        ChatRoom.findById(payload.chatId).lean().then((room) => {
          if (room && room.members) {
            room.members.forEach((member) => {
              const cleanMember = String(member || '').trim().toLowerCase();
              const cleanSender = String(payload.senderUsername || payload.senderName || '').trim().toLowerCase();
              if (cleanMember && cleanMember !== cleanSender) {
                io.to(cleanMember).emit('incoming_notification', {
                  chatId: payload.chatId,
                  senderName: payload.senderName || 'Chatter User',
                  senderUsername: payload.senderUsername || payload.senderName,
                  content: payload.content || payload.text || (payload.mediaType === 'image' ? '📷 Photo' : payload.mediaType === 'video' ? '🎥 Video' : '📎 Attachment'),
                  mediaType: payload.mediaType || 'text',
                  mediaUrl: payload.mediaUrl || '',
                  timestamp: new Date()
                });
              }
            });
          }
        }).catch(() => null);
      }

      try {
        if (payload.chatId && payload.senderId) {
          // 3. Save to MongoDB collection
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
            status: 'delivered',
            reactions: payload.reactions || {}
          }).catch((err) => {
            console.warn('[Chatter Socket] Message save warning:', err.message);
            return null;
          });

          if (newDoc) {
            payload.dbId = newDoc._id.toString();
          }

          // 4. Update ChatRoom snippet
          await ChatRoom.findByIdAndUpdate(payload.chatId, {
            lastMessage: {
              content: payload.text || payload.content || (payload.mediaType === 'image' ? '📷 Photo' : payload.mediaType === 'video' ? '🎥 Video' : '📎 Attachment'),
              senderName: payload.senderName || 'User',
              mediaType: payload.mediaType || 'text',
              timestamp: new Date()
            }
          }).catch(() => null);

          // 5. Asynchronously sync chat data to Cloudflare R2
          setTimeout(async () => {
            try {
              const recent = await Message.find({ chatId: payload.chatId }).sort({ createdAt: 1 }).limit(50);
              await saveChatToCloudflare(payload.chatId, recent);
            } catch (_cfErr) {}
          }, 300);
        }
      } catch (err) {
        console.warn('[Chatter Socket] Error processing message:', err.message);
      }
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

    // Google Meet / Telegram-style 1-on-1 & Room Network Calling Signaling
    socket.on('call_user', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('incoming_call', data);
      } else if (chatId) {
        socket.to(chatId).emit('incoming_call', data);
      }
    });

    socket.on('call_accepted', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('call_accepted', data);
      } else if (chatId) {
        socket.to(chatId).emit('call_accepted', data);
      }
    });

    socket.on('call_rejected', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('call_rejected', data);
      } else if (chatId) {
        socket.to(chatId).emit('call_rejected', data);
      }
    });

    socket.on('end_call', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('call_ended', data);
      } else if (chatId) {
        socket.to(chatId).emit('call_ended', data);
      }
    });

    socket.on('webrtc_offer', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('webrtc_offer', data);
      } else if (chatId) {
        socket.to(chatId).emit('webrtc_offer', data);
      }
    });

    socket.on('webrtc_answer', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('webrtc_answer', data);
      } else if (chatId) {
        socket.to(chatId).emit('webrtc_answer', data);
      }
    });

    socket.on('webrtc_ice_candidate', (data) => {
      const { targetUsername, chatId } = data || {};
      const cleanTarget = targetUsername ? String(targetUsername).trim().toLowerCase() : '';
      if (cleanTarget) {
        io.to(cleanTarget).emit('webrtc_ice_candidate', data);
      } else if (chatId) {
        socket.to(chatId).emit('webrtc_ice_candidate', data);
      }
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
