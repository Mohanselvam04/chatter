import React, { useState } from 'react';
import { Search, Plus, Bookmark, LogOut, Shield, Hash, Users, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ChatSidebar({
  rooms,
  activeRoomId,
  onSelectRoom,
  onOpenCreateModal,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange
}) {
  const { user, logout } = useAuth();

  const filteredRooms = rooms.filter((r) => {
    const matchesSearch = r.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === 'all') return true;
    if (filter === 'channel') return r.isGroup && (r.description?.toLowerCase().includes('channel') || r.name.toLowerCase().includes('channel'));
    if (filter === 'group') return r.isGroup;
    if (filter === 'direct') return !r.isGroup;
    return true;
  });

  return (
    <div className="w-80 bg-[#151921] border-r border-[#1E2430] flex flex-col h-full">
      {/* Top Search & Actions */}
      <div className="p-3 border-b border-[#1E2430] space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chats, media..."
              className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-xl pl-10 pr-3 py-2 text-xs focus:outline-none focus:border-[#00E5FF] text-white"
            />
          </div>
          <button
            onClick={onOpenCreateModal}
            title="Create New Channel or Room"
            className="p-2.5 rounded-xl bg-[#00E5FF] text-[#0B0E14] hover:opacity-90 cursor-pointer shadow-md transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Telegram Folder Tabs */}
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'channel', label: 'Channels' },
            { id: 'group', label: 'Groups' },
            { id: 'direct', label: 'Direct' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => onFilterChange(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                filter === tab.id
                  ? 'bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Real MongoDB Rooms List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#1E2430]/40">
        {filteredRooms.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#94A3B8]">
            No conversations found. Click "+" to create one!
          </div>
        ) : (
          filteredRooms.map((room) => {
            const isActive = activeRoomId === (room._id || room.id);
            const id = room._id || room.id;
            const isSaved = room.name?.toLowerCase().includes('saved');

            return (
              <button
                key={id}
                onClick={() => onSelectRoom(room)}
                className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition cursor-pointer ${
                  isActive ? 'bg-[#1E2430]' : 'hover:bg-[#1E2430]/50'
                }`}
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm text-[#0B0E14] shrink-0"
                  style={{ backgroundColor: room.avatarColor || '#00E5FF' }}
                >
                  {isSaved ? (
                    <Bookmark className="w-5 h-5 text-[#0B0E14]" />
                  ) : room.isGroup ? (
                    <Users className="w-5 h-5 text-[#0B0E14]" />
                  ) : (
                    room.name.slice(0, 2).toUpperCase()
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-semibold text-sm truncate text-white">{room.name}</span>
                    <span className="text-[10px] text-[#94A3B8] shrink-0">
                      {room.lastMessage?.timestamp
                        ? new Date(room.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '10:00 AM'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#94A3B8] truncate pr-2">
                      {room.lastMessage?.content || room.description || 'MongoDB & Cloudflare R2'}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* User Profile Bar at bottom */}
      <div className="p-3 bg-[#0B0E14] border-t border-[#1E2430] flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-[#0B0E14] shrink-0"
            style={{ backgroundColor: user?.avatarColor || '#00E5FF' }}
          >
            {user?.displayName?.slice(0, 2).toUpperCase() || 'U'}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{user?.displayName || user?.username}</div>
            <div className="text-[10px] text-[#00E5FF] truncate">@{user?.username} • Online</div>
          </div>
        </div>

        <button
          onClick={logout}
          title="Sign Out"
          className="p-2 rounded-xl bg-red-500/15 text-red-400 hover:bg-red-500/25 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
