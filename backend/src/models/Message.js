import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    chatId: {
      type: String,
      required: true,
      index: true
    },
    senderId: {
      type: String,
      required: true
    },
    senderName: {
      type: String,
      required: true
    },
    content: {
      type: String,
      default: ''
    },
    mediaType: {
      type: String,
      enum: ['text', 'image', 'video', 'file'],
      default: 'text'
    },
    mediaUrl: {
      type: String,
      default: ''
    },
    mediaThumbnail: {
      type: String,
      default: ''
    },
    fileMeta: {
      fileName: { type: String, default: '' },
      fileSize: { type: Number, default: 0 },
      fileSizeLabel: { type: String, default: '' },
      mimeType: { type: String, default: '' },
      duration: { type: Number, default: 0 },
      sha256: { type: String, default: '' }
    },
    replyTo: {
      id: { type: String, default: null },
      senderName: { type: String, default: null },
      content: { type: String, default: null }
    },
    reactions: {
      type: Map,
      of: Number,
      default: {}
    },
    selfDestructSec: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read'],
      default: 'read'
    }
  },
  {
    timestamps: true
  }
);

export const Message = mongoose.model('Message', messageSchema);
export default Message;
