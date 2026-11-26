import React, { useState, useRef } from 'react';
import { Paperclip, Send, Image, Video, FileText, X, Cloud } from 'lucide-react';

export default function MessageInput({ onSendMessage, onUploadMedia, isUploading }) {
  const [text, setText] = useState('');
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState(null); // { file, type, previewUrl, caption }

  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleSend = async () => {
    if (!text.trim() && !selectedMedia) return;

    if (selectedMedia) {
      // Upload & compress through backend to Cloudflare R2 student-lib/chatter
      const uploadResult = await onUploadMedia(selectedMedia.file);
      onSendMessage({
        content: selectedMedia.caption || text.trim(),
        mediaType: uploadResult.mediaType,
        mediaUrl: uploadResult.url,
        storage: uploadResult.storage || 'Cloudflare R2',
        fileMeta: {
          fileName: uploadResult.fileName,
          fileSizeLabel: uploadResult.fileSizeLabel
        }
      });
      setSelectedMedia(null);
    } else {
      onSendMessage({
        content: text.trim(),
        mediaType: 'text'
      });
    }

    setText('');
    setAttachmentMenuOpen(false);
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
    <div className="border-t border-[#1E2430] bg-[#151921] flex flex-col">
      {/* Hidden file inputs */}
      <input type="file" ref={photoInputRef} accept="image/*" onChange={handlePhotoSelect} className="hidden" />
      <input type="file" ref={videoInputRef} accept="video/*" onChange={handleVideoSelect} className="hidden" />
      <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />

      {/* Media Staging Preview Bar */}
      {selectedMedia && (
        <div className="p-3 bg-[#0B0E14] border-b border-[#1E2430] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {selectedMedia.type === 'image' && selectedMedia.previewUrl ? (
              <img
                src={selectedMedia.previewUrl}
                alt="Upload preview"
                className="w-12 h-12 rounded-xl object-cover border border-[#00E5FF]"
              />
            ) : selectedMedia.type === 'video' ? (
              <div className="w-12 h-12 rounded-xl bg-black flex items-center justify-center border border-[#00E5FF] text-[#00E5FF]">
                🎥
              </div>
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[#1E2430] flex items-center justify-center text-[#00E5FF]">
                📎
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span className="truncate max-w-xs">{selectedMedia.file.name}</span>
              </div>
              <div className="text-[11px] text-[#00E5FF]">
                Will compress & upload to Cloudflare R2 (student-lib/chatter) • {(selectedMedia.file.size / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Add caption..."
              value={selectedMedia.caption}
              onChange={(e) => setSelectedMedia({ ...selectedMedia, caption: e.target.value })}
              className="bg-[#151921] border border-[#1E2430] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#00E5FF] w-48 sm:w-64"
            />
            <button
              onClick={() => setSelectedMedia(null)}
              className="p-1.5 rounded-xl bg-red-500/20 text-red-400 hover:bg-red-500/30 cursor-pointer"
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
            onClick={() => setAttachmentMenuOpen(!attachmentMenuOpen)}
            className={`p-3 rounded-2xl cursor-pointer transition ${
              attachmentMenuOpen ? 'bg-[#00E5FF] text-[#0B0E14]' : 'bg-[#1E2430] text-[#00E5FF] hover:bg-[#252e3d]'
            }`}
          >
            <Paperclip className="w-5 h-5" />
          </button>

          {/* Attachment Popup Menu */}
          {attachmentMenuOpen && (
            <div className="absolute bottom-16 left-0 w-64 bg-[#151921] border border-[#1E2430] rounded-3xl p-3 shadow-2xl z-50 space-y-1.5">
              <div className="text-[11px] font-bold text-[#94A3B8] px-2 py-1 uppercase tracking-wider flex justify-between items-center">
                <span>Upload & Compress</span>
                <span className="text-[#00E5FF] text-[9px] font-mono">student-lib/chatter</span>
              </div>
              <button
                onClick={() => photoInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#1E2430] text-xs font-semibold text-white cursor-pointer transition"
              >
                <div className="w-8 h-8 rounded-xl bg-[#00E5FF]/15 text-[#00E5FF] flex items-center justify-center">
                  <Image className="w-4 h-4" />
                </div>
                <span>Share Photo (Auto-Compress)</span>
              </button>
              <button
                onClick={() => videoInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#1E2430] text-xs font-semibold text-white cursor-pointer transition"
              >
                <div className="w-8 h-8 rounded-xl bg-[#6366F1]/20 text-[#6366F1] flex items-center justify-center">
                  <Video className="w-4 h-4" />
                </div>
                <span>Share Video (Cloudflare R2)</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#1E2430] text-xs font-semibold text-white cursor-pointer transition"
              >
                <div className="w-8 h-8 rounded-xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center">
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
          placeholder="Write a message or paste Cloudflare media link..."
          className="flex-1 bg-[#0B0E14] border border-[#1E2430] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
        />

        <button
          onClick={handleSend}
          disabled={isUploading || (!text.trim() && !selectedMedia)}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-bold text-sm flex items-center gap-2 cursor-pointer shadow-lg shadow-[#00E5FF]/20 hover:opacity-95 transition disabled:opacity-50"
        >
          <Send className="w-4 h-4 -rotate-12 translate-x-0.5" />
          <span className="hidden sm:inline">{isUploading ? 'Uploading...' : 'Send'}</span>
        </button>
      </div>
    </div>
  );
}
