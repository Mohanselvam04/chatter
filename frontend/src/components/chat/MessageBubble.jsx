import React from 'react';
import { Check, CheckCheck, Eye, Play, FileText, Download } from 'lucide-react';

export default function MessageBubble({ message, isMe, onMediaClick }) {
  const isImage = message.mediaType === 'image' && message.mediaUrl;
  const isVideo = message.mediaType === 'video' && message.mediaUrl;
  const isFile = message.mediaType === 'file' || message.fileTransfer;

  const displayTime =
    message.time ||
    (message.createdAt
      ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '');

  return (
    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} my-1`}>
      <div
        className={`max-w-md lg:max-w-lg rounded-3xl p-3.5 shadow-lg transition ${
          isMe
            ? 'bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-500 text-white font-medium shadow-cyan-500/15 rounded-br-md'
            : 'bg-[#171E30]/95 border border-indigo-400/20 text-[#F8FAFC] shadow-black/25 rounded-bl-md'
        }`}
      >
        {/* Sender Name & Timestamp */}
        <div className="flex items-center justify-between gap-4 mb-1 text-[11px]">
          <span className={`font-bold ${isMe ? 'text-white/95' : 'text-cyan-400'}`}>
            {message.senderName}
          </span>
          <div className={`flex items-center gap-1 ${isMe ? 'text-white/85' : 'text-[#94A3B8]'}`}>
            <span>{displayTime}</span>
            {isMe &&
              (message.status === 'sent' ? (
                <Check className="w-3.5 h-3.5 text-white" title="Sent" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5 text-white" title="Delivered" />
              ))}
          </div>
        </div>

        {/* Photo Renderer */}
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
            <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] text-white flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
              <Eye className="w-3 h-3" /> View Photo
            </div>
          </div>
        )}

        {/* Video Renderer */}
        {isVideo && (
          <div className="relative rounded-2xl overflow-hidden mb-2 bg-black/40">
            <video src={message.mediaUrl} controls className="w-full max-h-80 rounded-2xl object-cover" />
            <div className="flex items-center justify-between text-[10px] text-white/80 px-2.5 py-1 bg-black/50">
              <span className="flex items-center gap-1">
                <Play className="w-3 h-3 text-cyan-400" /> Video
              </span>
              <span>{message.fileMeta?.fileSizeLabel || 'HD'}</span>
            </div>
          </div>
        )}

        {/* File Attachment */}
        {isFile && (
          <div className="mt-1 p-3 rounded-2xl bg-black/25 text-[#F8FAFC] text-xs space-y-1.5 border border-white/10">
            <div className="flex items-center justify-between gap-3 font-bold text-cyan-200">
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate">
                  {message.fileTransfer?.title || message.fileMeta?.fileName || 'Document'}
                </span>
              </span>
              {message.mediaUrl ? (
                <a
                  href={message.mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                  title="Download file"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span className="shrink-0">
                  {message.fileTransfer?.sizeLabel || message.fileMeta?.fileSizeLabel}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Text Content */}
        {message.content && <div className="text-sm leading-relaxed px-0.5 break-words">{message.content}</div>}

        {/* Reactions */}
        {message.reactions && Object.keys(message.reactions).length > 0 && (
          <div className="flex gap-1.5 mt-2">
            {Object.entries(message.reactions).map(([emoji, count]) => (
              <span key={emoji} className="px-2 py-0.5 rounded-full bg-black/25 text-xs font-bold">
                {emoji} {count}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
