import React, { useState, useEffect } from 'react';
import { Cloud, Database } from 'lucide-react';
import { cloudflareApi } from '../../services/api';

export default function StatusBadge() {
  const [cfStatus, setCfStatus] = useState({ connected: true, bucket: 'student-lib', folder: 'chatter' });

  useEffect(() => {
    cloudflareApi.getStatus().then((res) => {
      if (res && res.connected) {
        setCfStatus(res);
      }
    }).catch(() => null);
  }, []);

  return (
    <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/20 text-[11px] text-[#00E5FF]">
      <span className="flex items-center gap-1 font-medium">
        <Database className="w-3 h-3" /> MongoDB Chatter
      </span>
      <span>•</span>
      <span className="flex items-center gap-1 font-medium">
        <Cloud className="w-3 h-3" /> Cloudflare R2 ({cfStatus.bucket || 'student-lib'}/{cfStatus.folder || 'chatter'})
      </span>
    </div>
  );
}
