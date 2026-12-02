import React from 'react';
import { Phone, Video, Timer, Users } from 'lucide-react';

export default function ChatHeader({
  room,
  currentUsername,
  typingUser,
  selfDestructSec,
  onToggleTimer,
  onStartAudioCall,
  onStartVideoCall,
  inCall
}) {
  if (!room) return null;

  // Show the other participant's name for 1-to-1 conversations
  let displayRoomName = room.name;
  if (!room.isGroup && Array.isArray(room.members) && currentUsername) {
    const otherMember = room.members.find(
      (m) => String(m).toLowerCase() !== String(currentUsername).toLowerCase()
    );
    if (otherMember) {
      displayRoomName = `@${otherMember}`;
    }
  }

  return (
    <div className="h-16 bg-gradient-to-r from-[#131826] via-[#171E30] to-[#131826] border-b border-indigo-500/20 px-4 flex items-center justify-between shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-xs text-white shadow-lg ring-2 ring-white/15 shrink-0"
          style={{
            background: room.avatarColor
              ? `linear-gradient(135deg, ${room.avatarColor}, #6366F1)`
              : 'linear-gradient(135deg, #06B6D4, #EC4899)'
          }}
        >
          {room.isGroup ? (
            <Users className="w-5 h-5 text-white" />
          ) : (
            displayRoomName.replace(/^@/, '').slice(0, 2).toUpperCase()
          )}
        </div>
        <div className="min-w-0">
          <div className="font-bold text-sm text-white flex items-center gap-2 truncate">
            <span className="truncate">{displayRoomName}</span>
            {room.isGroup && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/20 text-cyan-300 border border-cyan-400/30 font-semibold uppercase shrink-0">
                Group
              </span>
            )}
          </div>
          <div className="text-xs flex items-center gap-1.5">
            {typingUser ? (
              <span className="italic text-fuchsia-400 font-medium">{typingUser} is typing...</span>
            ) : (
              <span className="text-emerald-400 flex items-center gap-1.5 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                {room.isGroup
                  ? `${room.members?.length || 1} participant${room.members?.length > 1 ? 's' : ''}`
                  : 'Online • Ready to chat & call'}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Voice Call Button */}
        <button
          type="button"
          onClick={onStartAudioCall}
          disabled={inCall}
          title="Start Voice Call over Network"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-300 border border-emerald-400/35 text-xs font-bold cursor-pointer hover:from-emerald-500 hover:to-teal-500 hover:text-white transition disabled:opacity-40 shadow-sm"
        >
          <Phone className="w-4 h-4" />
          <span className="hidden md:inline">Audio Call</span>
        </button>

        {/* Google Meet-style Video Call Button */}
        <button
          type="button"
          onClick={onStartVideoCall}
          disabled={inCall}
          title="Start Video Call over Network (like Google Meet)"
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-fuchsia-500 text-white text-xs font-bold cursor-pointer hover:opacity-95 transition disabled:opacity-40 shadow-md shadow-cyan-500/20"
        >
          <Video className="w-4 h-4" />
          <span className="hidden sm:inline">Video Call</span>
        </button>

        {/* Disappearing Message Timer */}
        <button
          type="button"
          onClick={onToggleTimer}
          title="Toggle Self-Destruct Message Timer"
          className={`flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
            selfDestructSec > 0
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'bg-[#1E2538] text-[#94A3B8] hover:text-white border border-white/5'
          }`}
        >
          <Timer className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{selfDestructSec === 0 ? 'Timer' : `${selfDestructSec}s`}</span>
        </button>
      </div>
    </div>
  );
}
