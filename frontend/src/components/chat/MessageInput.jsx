import React, { useState, useRef } from 'react';
import { Paperclip, Send, Image, Video, FileText, X } from 'lucide-react';

export default function MessageInput({ onSendMessage, onUploadMedia, isUploading }) {
  const [text, setText] = useState('');
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [sending, setSending] = useState(false);

  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleSend = async () => {
    if (sending) return;
    if (!text.trim() && !selectedMedia) return;

    setSending(true);
    try {
      if (selectedMedia) {
        const uploadResult = await onUploadMedia(selectedMedia.file);
        await onSendMessage({
          content: selectedMedia.caption || text.trim(),
          mediaType: uploadResult.mediaType,
          mediaUrl: uploadResult.url,
          fileMeta: {
            fileName: uploadResult.fileName,
            fileSizeLabel: uploadResult.fileSizeLabel
          }
        });
        setSelectedMedia(null);
      } else {
        await onSendMessage({
          content: text.trim(),
          mediaType: 'text'
        });
      }
      setText('');
      setAttachmentMenuOpen(false);
    } finally {
      setSending(false);
    }
  };

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedMedia({
      file,
      type: 'image',
      previewUrl: URL.createObjectURL(file),
      caption: ''
    });
    setAttachmentMenuOpen(false);
  };

  const handleVideoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedMedia({
      file,
      type: 'video',
      previewUrl: URL.createObjectURL(file),
      caption: ''
    });
    setAttachmentMenuOpen(false);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedMedia({
      file,
      type: 'file',
      previewUrl: null,
      caption: ''
    });
    setAttachmentMenuOpen(false);
  };

  return (
    <div className="border-t border-indigo-500/20 bg-[#131826] flex flex-col">
      <input type="file" ref={photoInputRef} accept="image/*" onChange={handlePhotoSelect} className="hidden" />
      <input type="file" ref={videoInputRef} accept="video/*" onChange={handleVideoSelect} className="hidden" />
      <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />

      {/* Media Staging Preview Bar */}
      {selectedMedia && (
        <div className="p-3 bg-[#0B0F1A] border-b border-indigo-500/20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {selectedMedia.type === 'image' && selectedMedia.previewUrl ? (
              <img
                src={selectedMedia.previewUrl}
                alt="Upload preview"
                className="w-12 h-12 rounded-xl object-cover border-2 border-cyan-400"
              />
            ) : selectedMedia.type === 'video' ? (
              <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center border border-indigo-400 text-indigo-300">
                🎥
              </div>
            ) : (
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-300">
                📎
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-white truncate max-w-xs">{selectedMedia.file.name}</div>
              <div className="text-[11px] text-cyan-400">
                Ready to send • {(selectedMedia.file.size / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Add caption..."
              value={selectedMedia.caption}
              onChange={(e) => setSelectedMedia({ ...selectedMedia, caption: e.target.value })}
              className="bg-[#131826] border border-indigo-500/25 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400 w-44 sm:w-64"
            />
            <button
              onClick={() => setSelectedMedia(null)}
              className="p-1.5 rounded-xl bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Input Field & Attachments */}
      <div className="p-3 flex items-center gap-2 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => setAttachmentMenuOpen(!attachmentMenuOpen)}
            className={`p-3 rounded-2xl cursor-pointer transition ${
              attachmentMenuOpen
                ? 'bg-gradient-to-r from-cyan-400 to-indigo-500 text-white shadow-md'
                : 'bg-[#1D253A] text-cyan-400 hover:bg-[#26304B]'
            }`}
          >
            <Paperclip className="w-5 h-5" />
          </button>

          {attachmentMenuOpen && (
            <div className="absolute bottom-16 left-0 w-60 bg-[#151C2E] border border-indigo-500/30 rounded-3xl p-3 shadow-2xl z-50 space-y-1.5">
              <div className="text-[11px] font-bold text-[#94A3B8] px-2 py-1 uppercase tracking-wider">
                Share Media
              </div>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#1F2942] text-xs font-semibold text-white cursor-pointer transition"
              >
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                  <Image className="w-4 h-4" />
                </div>
                <span>Share Photo</span>
              </button>
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#1F2942] text-xs font-semibold text-white cursor-pointer transition"
              >
                <div className="w-8 h-8 rounded-xl bg-fuchsia-500/20 text-fuchsia-400 flex items-center justify-center">
                  <Video className="w-4 h-4" />
                </div>
                <span>Share Video</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#1F2942] text-xs font-semibold text-white cursor-pointer transition"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <span>Send File / Document</span>
              </button>
            </div>
          )}
        </div>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Type a message..."
          className="flex-1 bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400 text-white transition"
        />

        <button
          type="button"
          onClick={handleSend}
          disabled={sending || isUploading || (!text.trim() && !selectedMedia)}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-sm flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20 hover:opacity-95 transition disabled:opacity-50"
        >
          <Send className="w-4 h-4 -rotate-12 translate-x-0.5" />
          <span className="hidden sm:inline">{sending || isUploading ? 'Sending...' : 'Send'}</span>
        </button>
      </div>
    </div>
  );
}
