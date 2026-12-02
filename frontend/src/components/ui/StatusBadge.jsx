import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function StatusBadge() {
  return (
    <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/15 via-cyan-500/15 to-indigo-500/15 border border-emerald-400/30 text-[11px] text-emerald-300 shadow-sm">
      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
      <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
      <span className="font-semibold">Live • Auto-Saved &amp; Encrypted</span>
    </div>
  );
}
