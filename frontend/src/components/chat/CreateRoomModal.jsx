import React, { useState } from 'react';
import { X, Users, Hash, Plus } from 'lucide-react';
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
      setError('Please provide a name for the channel or room.');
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
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create room in MongoDB.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-[#151921] border border-[#1E2430] rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#00E5FF]/20 text-[#00E5FF] flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Create New Channel</h3>
              <p className="text-[10px] text-[#00E5FF]">Stored in MongoDB Chatter collection</p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#94A3B8] hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Channel / Room Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cloudflare Engineering"
              className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Official sync channel for R2 and MongoDB"
              className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isGroup"
              checked={isGroup}
              onChange={(e) => setIsGroup(e.target.checked)}
              className="rounded accent-[#00E5FF] w-4 h-4"
            />
            <label htmlFor="isGroup" className="text-xs text-[#94A3B8] cursor-pointer">
              Public squad / channel (multiple members can join)
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-2xl bg-[#1E2430] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-bold text-xs cursor-pointer shadow-lg hover:opacity-95 transition"
            >
              {loading ? 'Creating in MongoDB...' : 'Create in MongoDB'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
