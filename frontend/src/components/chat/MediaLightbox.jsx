import React from 'react';
import { X, Image as ImageIcon, Download } from 'lucide-react';

export default function MediaLightbox({ media, onClose }) {
  if (!media) return null;

  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-6 z-50">
      {/* Top Header */}
      <div className="w-full flex justify-between items-center text-xs text-[#94A3B8]">
        <span className="flex items-center gap-2 text-cyan-400 font-semibold">
          <ImageIcon className="w-4 h-4" /> Media Preview
        </span>
        <div className="flex items-center gap-2">
          <a
            href={media.url}
            download
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-full bg-white/10 text-white hover:bg-cyan-500/30 transition"
            title="Download Media"
          >
            <Download className="w-4 h-4" />
          </a>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 text-white hover:bg-rose-500/40 cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image View */}
      <div className="flex-1 flex items-center justify-center p-4 max-w-5xl w-full">
        <img
          src={media.url}
          alt="Full screen media"
          className="max-h-[82vh] max-w-full object-contain rounded-2xl shadow-2xl"
        />
      </div>

      <div className="text-[11px] text-[#94A3B8]">
        Click outside or close to return to chat
      </div>
    </div>
  );
}
