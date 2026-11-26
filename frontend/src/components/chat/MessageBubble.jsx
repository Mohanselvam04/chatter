import React from 'react';
import { CheckCheck, Eye, Play, FileText, Cloud } from 'lucide-react';

export default function MessageBubble({ message, isMe, onMediaClick }) {
  const isImage = message.mediaType === 'image' && message.mediaUrl;
  const isVideo = message.mediaType === 'video' && message.mediaUrl;
  const isFile = message.mediaType === 'file' || message.fileTransfer;

  const displayTime = message.time || (message.createdAt ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '10:00 AM');

  return (
    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} my-1`}>
      <div
        className={`max-w-md lg:max-w-lg rounded-3xl p-3 shadow-lg ${
          isMe
            ? 'bg-gradient-to-tr from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-medium'
            : 'bg-[#151921] border border-[#1E2430] text-[#F8FAFC]'
        }`}
      >
        {/* Sender Name & Meta */}
        <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px]">
          <span className={`font-bold ${isMe ? 'text-[#0B0E14]/90' : 'text-[#00E5FF]'}`}>
            {message.senderName}
          </span>
          <div className="flex items-center gap-1 opacity-80">
            {message.storage && (
              <span className="text-[9px] px-1 rounded bg-black/20 text-[#00E5FF] font-mono flex items-center gap-0.5">
                <Cloud className="w-2.5 h-2.5" /> R2
              </span>
            )}
            <span>{displayTime}</span>
            {isMe && <CheckCheck className="w-3.5 h-3.5 text-[#0B0E14]" />}
          </div>
        </div>

        {/* Compressed Photo Renderer */}
        {isImage && (
          <div
            className="relative rounded-2xl overflow-hidden mb-2 cursor-pointer group bg-black/20"
            onClick={() => onMediaClick && onMediaClick({ type: 'image', url: message.mediaUrl })}
          >
            <img
              src={message.mediaUrl}
              alt="Shared Media"
              className="w-full max-h-80 object-cover rounded-2xl transition group-hover:scale-105 duration-300"
              loading="lazy"
            />
            <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-lg text-[10px] text-white flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
              <Eye className="w-3 h-3" /> View (Cloudflare R2)
            </div>
          </div>
        )}

        {/* Video Renderer */}
        {isVideo && (
          <div className="relative rounded-2xl overflow-hidden mb-2 bg-black/40">
            <video
              src={message.mediaUrl}
              controls
              className="w-full max-h-80 rounded-2xl object-cover"
            />
            <div className="flex items-center justify-between text-[10px] text-white/80 px-2 py-1 bg-black/50">
              <span className="flex items-center gap-1">
                <Play className="w-3 h-3" /> Cloudflare R2 Stream
              </span>
              <span>{message.fileMeta?.fileSizeLabel || 'Video Stream'}</span>
            </div>
          </div>
        )}

        {/* File Transfer */}
        {isFile && (
          <div className="mt-1 p-3 rounded-2xl bg-[#0B0E14]/90 text-[#F8FAFC] text-xs space-y-1.5">
            <div className="flex justify-between font-bold text-[#00E5FF]">
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="w-4 h-4 text-[#00E5FF] shrink-0" />
                <span className="truncate">{message.fileTransfer?.title || message.fileMeta?.fileName || 'Document'}</span>
              </span>
              <span className="shrink-0">{message.fileTransfer?.sizeLabel || message.fileMeta?.fileSizeLabel}</span>
            </div>
            <div className="text-[10px] text-[#94A3B8]">
              Verified on Cloudflare R2 (student-lib/chatter)
            </div>
          </div>
        )}

        {/* Text Content */}
        {message.content && (
          <div className="text-sm leading-relaxed px-1">
            {message.content}
          </div>
        )}

        {/* Reactions */}
        {message.reactions && Object.keys(message.reactions).length > 0 && (
          <div className="flex gap-1.5 mt-2">
            {Object.entries(message.reactions).map(([emoji, count]) => (
              <span
                key={emoji}
                className="px-2 py-0.5 rounded-full bg-black/25 text-xs font-bold"
              >
                {emoji} {count}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
