import React, { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { chatApi } from '../../services/api';

export default function CreateRoomModal({ isOpen, onClose, onRoomCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isGroup, setIsGroup] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a name for the group or channel.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const room = await chatApi.createRoom({
        name: name.trim(),
        description: description.trim(),
        isGroup
      });
      onRoomCreated(room);
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create group.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-[#131826] border border-indigo-500/25 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-400 to-fuchsia-500 text-white flex items-center justify-center shadow-md">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Create New Group</h3>
              <p className="text-[11px] text-cyan-400">Start a shared conversation or channel</p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#94A3B8] hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Group / Channel Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Friends Hangout"
              className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Group chat & calls"
              className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isGroup"
              checked={isGroup}
              onChange={(e) => setIsGroup(e.target.checked)}
              className="rounded accent-cyan-400 w-4 h-4"
            />
            <label htmlFor="isGroup" className="text-xs text-[#94A3B8] cursor-pointer">
              Public group / channel (multiple members can join)
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-2xl bg-[#1E2538] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-xs cursor-pointer shadow-lg hover:opacity-95 transition"
            >
              {loading ? 'Creating...' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
