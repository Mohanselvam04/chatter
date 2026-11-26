import mongoose from 'mongoose';

const chatRoomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    isGroup: {
      type: Boolean,
      default: false
    },
    members: [
      {
        type: String,
        trim: true
      }
    ],
    avatarUrl: {
      type: String,
      default: ''
    },
    pinnedMsgId: {
      type: String,
      default: null
    },
    description: {
      type: String,
      default: 'Chatter private conversation'
    },
    lastMessage: {
      content: { type: String, default: '' },
      senderName: { type: String, default: '' },
      mediaType: { type: String, default: 'text' },
      timestamp: { type: Date, default: Date.now }
    }
  },
  {
    timestamps: true
  }
);

export const ChatRoom = mongoose.model('ChatRoom', chatRoomSchema);
export default ChatRoom;
