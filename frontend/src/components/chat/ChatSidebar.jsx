import React, { useState, useEffect } from 'react';
import { Search, Plus, Bookmark, LogOut, Shield, Hash, Users, MessageSquare, UserCheck, MessageCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { chatApi } from '../../services/api';

export default function ChatSidebar({
  rooms,
  activeRoomId,
  onSelectRoom,
  onOpenCreateModal,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  onDirectChatStarted
}) {
  const { user, logout } = useAuth();
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  // Live Dynamic Search against MongoDB Chatter User_details collection
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let isMounted = true;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const users = await chatApi.searchUsers(searchQuery.trim(), user?.username);
        if (isMounted) {
          setSearchResults(users || []);
        }
      } catch (err) {
        console.warn('[Chatter Search] User search notice:', err.message);
      } finally {
        if (isMounted) setIsSearching(false);
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, user?.username]);

  // Start or open 1-on-1 direct conversation with a real user
  const handleStartDirectChat = async (targetUser) => {
    if (!user) return;
    try {
      const room = await chatApi.getOrCreateDirectChat(user.username, targetUser.username);
      if (onDirectChatStarted) {
        onDirectChatStarted(room);
      }
      onSelectRoom(room);
      onSearchChange(''); // Reset search bar
    } catch (err) {
      console.error('[Chatter] Failed to start direct chat:', err);
    }
  };

  const filteredRooms = rooms.filter((r) => {
    const matchesSearch = r.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (searchQuery.trim() && !matchesSearch) return false;
    if (filter === 'all') return true;
    if (filter === 'group') return r.isGroup;
    if (filter === 'direct') return !r.isGroup;
    return true;
  });

  return (
    <div className="w-80 bg-[#101524] border-r border-indigo-500/20 flex flex-col h-full">
      {/* Top Search & Actions */}
      <div className="p-3 border-b border-indigo-500/20 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search people or chats..."
              className="w-full bg-[#080B14] border border-indigo-500/25 rounded-xl pl-10 pr-3 py-2 text-xs focus:outline-none focus:border-cyan-400 text-white"
            />
          </div>
          <button
            onClick={onOpenCreateModal}
            title="Create New Group"
            className="p-2.5 rounded-xl bg-gradient-to-tr from-cyan-400 to-fuchsia-500 text-white hover:opacity-90 cursor-pointer shadow-md transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'direct', label: 'Direct' },
            { id: 'group', label: 'Groups' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => onFilterChange(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                filter === tab.id
                  ? 'bg-gradient-to-r from-cyan-500/25 to-indigo-500/25 text-cyan-300 border border-cyan-400/35'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Results & Real MongoDB Conversations */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#1E2430]/40">
        {/* Dynamic User Search Section */}
        {searchQuery.trim() && (
          <div className="bg-[#0B0E14]/80 p-2.5 border-b border-[#1E2430]">
            <div className="text-[10px] font-bold tracking-wider uppercase text-[#00E5FF] px-2 mb-1.5 flex items-center justify-between">
              <span>Real Registered Users ({searchResults.length})</span>
              {isSearching && <span className="text-[9px] text-[#94A3B8] animate-pulse">Searching...</span>}
            </div>

            {searchResults.length === 0 && !isSearching ? (
              <div className="p-3 text-center text-xs text-[#94A3B8]">
                No registered users found matching "{searchQuery}"
              </div>
            ) : (
              <div className="space-y-1">
                {searchResults.map((targetUser) => (
                  <div
                    key={targetUser._id || targetUser.id}
                    onClick={() => handleStartDirectChat(targetUser)}
                    className="p-2 rounded-xl bg-[#151921] hover:bg-[#1E2430] flex items-center justify-between cursor-pointer transition border border-transparent hover:border-[#00E5FF]/30"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-[#0B0E14] shrink-0"
                        style={{ backgroundColor: targetUser.avatarColor || '#00E5FF' }}
                      >
                        {targetUser.displayName?.slice(0, 2).toUpperCase() || targetUser.username.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-white truncate">
                          {targetUser.displayName || targetUser.name || targetUser.username}
                        </div>
                        <div className="text-[10px] text-[#00E5FF] truncate">
                          @{targetUser.username}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-lg bg-[#00E5FF]/20 text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#0B0E14] text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <MessageCircle className="w-3 h-3" /> Chat
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Existing Conversations List */}
        {filteredRooms.length === 0 && !searchQuery.trim() ? (
          <div className="p-6 text-center text-xs text-[#94A3B8] space-y-2">
            <MessageSquare className="w-8 h-8 text-[#94A3B8]/40 mx-auto" />
            <p>No active conversations yet.</p>
            <p className="text-[11px] text-[#64748B]">
              Type a username above to search and chat with real users, or click "+" to create a group!
            </p>
          </div>
        ) : (
          filteredRooms.map((room) => {
            const isActive = activeRoomId === (room._id || room.id);
            const id = room._id || room.id;

            // Determine display name for 1-on-1 direct rooms
            let displayRoomName = room.name;
            if (!room.isGroup && Array.isArray(room.members) && user?.username) {
              const otherMember = room.members.find((m) => m.toLowerCase() !== user.username.toLowerCase());
              if (otherMember) {
                displayRoomName = `@${otherMember}`;
              }
            }

            return (
              <button
                key={id}
                onClick={() => onSelectRoom(room)}
                className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/20 via-indigo-500/15 to-fuchsia-500/10 border-l-4 border-cyan-400'
                    : 'hover:bg-[#1A2135]/70'
                }`}
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm text-white shrink-0 relative shadow-md"
                  style={{
                    background: room.avatarColor
                      ? `linear-gradient(135deg, ${room.avatarColor}, #6366F1)`
                      : 'linear-gradient(135deg, #06B6D4, #EC4899)'
                  }}
                >
                  {room.isGroup ? (
                    <Users className="w-5 h-5 text-[#0B0E14]" />
                  ) : (
                    displayRoomName.replace(/^@/, '').slice(0, 2).toUpperCase()
                  )}
                  {/* Online dot for direct */}
                  {!room.isGroup && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-[#151921] rounded-full" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-semibold text-sm truncate text-white">{displayRoomName}</span>
                    <span className="text-[10px] text-[#94A3B8] shrink-0">
                      {room.lastMessage?.timestamp
                        ? new Date(room.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '10:00 AM'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#94A3B8] truncate pr-2">
                      {room.lastMessage?.content || room.description || 'Direct conversation'}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* User Profile Bar at bottom */}
      <div className="p-3 bg-[#080B14] border-t border-indigo-500/20 flex items-center justify-between">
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
