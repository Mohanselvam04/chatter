import React from 'react';
import { X, Cloud, Download } from 'lucide-react';

export default function MediaLightbox({ media, onClose }) {
  if (!media) return null;

  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-6 z-50 animate-fade-in">
      {/* Top Header */}
      <div className="w-full flex justify-between items-center text-xs text-[#94A3B8]">
        <span className="flex items-center gap-1.5 text-[#00E5FF] font-semibold">
          <Cloud className="w-4 h-4" /> Cloudflare R2 Media (student-lib/chatter)
        </span>
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image View */}
      <div className="flex-1 flex items-center justify-center p-4 max-w-5xl w-full">
        <img
          src={media.url}
          alt="Full screen media"
          className="max-h-[82vh] max-w-full object-contain rounded-2xl shadow-2xl"
        />
      </div>

      {/* Bottom Footer */}
      <div className="text-[11px] text-[#64748B]">
        Stored in Cloudflare R2 Bucket: student-lib • Folder: chatter/media
      </div>
    </div>
  );
}
