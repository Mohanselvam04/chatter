import React from 'react';
import { Cloud, Monitor, Timer, Video, Users } from 'lucide-react';

export default function ChatHeader({
  room,
  typingUser,
  onSyncCloudflare,
  isSyncing,
  selfDestructSec,
  onToggleTimer,
  onOpenScreenShare
}) {
  if (!room) return null;

  return (
    <div className="h-16 bg-[#151921] border-b border-[#1E2430] px-4 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-xs text-[#0B0E14]"
          style={{ backgroundColor: room.avatarColor || '#00E5FF' }}
        >
          {room.name.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="font-bold text-sm text-white flex items-center gap-2">
            {room.name}
            {room.isGroup && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00E5FF]/10 text-[#00E5FF] font-medium uppercase">
                Channel
              </span>
            )}
          </div>
          <div className="text-xs text-[#00E5FF] flex items-center gap-1.5">
            {typingUser ? (
              <span className="italic">{typingUser} is typing...</span>
            ) : (
              <span>
                {room.members?.length || 1} participant{room.members?.length > 1 ? 's' : ''} • MongoDB & Cloudflare R2
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Sync R2 Button */}
        <button
          onClick={onSyncCloudflare}
          disabled={isSyncing}
          title="Archive and compress chat to Cloudflare R2 (student-lib/chatter)"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30 text-xs font-semibold cursor-pointer hover:bg-[#00E5FF]/25 transition"
        >
          <Cloud className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isSyncing ? 'Syncing...' : 'Sync R2'}</span>
        </button>

        {/* Timer */}
        <button
          onClick={onToggleTimer}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
            selfDestructSec > 0
              ? 'bg-red-500/20 text-red-400 border border-red-500/40'
              : 'bg-[#1E2430] text-[#94A3B8] hover:text-white'
          }`}
        >
          ⏱️ {selfDestructSec === 0 ? 'Timer: OFF' : `${selfDestructSec}s`}
        </button>

        {/* 4K60 Screen Share */}
        <button
          onClick={onOpenScreenShare}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6366F1]/20 text-[#00E5FF] border border-[#6366F1]/40 text-xs font-bold cursor-pointer hover:opacity-90 transition"
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>4K60</span>
        </button>
      </div>
    </div>
  );
}
