import React, { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble';

export default function MessageList({ messages, currentUserId, onMediaClick }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {messages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#94A3B8]">
          <div className="w-12 h-12 rounded-2xl bg-[#151921] border border-[#1E2430] flex items-center justify-center mb-3">
            💬
          </div>
          <p className="text-sm font-semibold text-white">No messages in this room yet</p>
          <p className="text-xs text-[#94A3B8] mt-1">Send a message or share a photo/video below!</p>
        </div>
      ) : (
        messages.map((m, index) => {
          const isMe = m.senderId === currentUserId;
          return (
            <MessageBubble
              key={m._id || m.id || index}
              message={m}
              isMe={isMe}
              onMediaClick={onMediaClick}
            />
          );
        })
      )}
      <div ref={bottomRef} />
    </div>
  );
}
