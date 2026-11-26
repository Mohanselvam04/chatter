import React, { useState } from 'react';
import { Send, User, Mail, Sparkles, KeyRound, UserPlus, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const AVATAR_COLORS = ['#00E5FF', '#6366F1', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

export default function RegisterPage({ onNavigate }) {
  const { register } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [avatarColor, setAvatarColor] = useState('#00E5FF');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please fill in required fields.');
      return;
    }

    const hasMinLength = password.length >= 6;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password);

    if (!hasMinLength || !hasUpper || !hasLower || !hasSpecial) {
      setError('Password must be at least 6 combined characters, containing uppercase (A-Z), lowercase (a-z), and a special character (!@#$).');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim() || undefined,
        displayName: displayName.trim() || username.trim(),
        password,
        avatarColor
      });
    } catch (err) {
      setError(err.message || 'Registration failed. Username or email may already be taken.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#0B0E14] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="bg-[#151921] border border-[#1E2430] rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#00E5FF] to-[#6366F1] flex items-center justify-center mx-auto shadow-lg shadow-[#00E5FF]/20">
            <Send className="w-8 h-8 text-[#0B0E14] -rotate-12 translate-x-0.5" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
            Create Account
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Stored directly in MongoDB • Cloudflare R2 Sync
          </p>
        </div>

        {/* Tab switch */}
        <div className="grid grid-cols-2 bg-[#0B0E14] p-1.5 rounded-2xl border border-[#1E2430]">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 text-[#94A3B8] hover:text-white cursor-pointer transition"
          >
            Sign In
          </button>
          <button
            type="button"
            className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-[#00E5FF] text-[#0B0E14]"
          >
            <UserPlus className="w-3.5 h-3.5" /> Create Account
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Username / Handle *</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. rajith"
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Email Address *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. rajith@example.com (for password recovery)"
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Display Name</label>
            <div className="relative">
              <Sparkles className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Rajith Kumar"
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Profile Color</label>
            <div className="flex gap-2 py-1">
              {AVATAR_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setAvatarColor(col)}
                  style={{ backgroundColor: col }}
                  className={`w-7 h-7 rounded-full cursor-pointer transition ${
                    avatarColor === col ? 'ring-2 ring-white scale-110' : 'opacity-60'
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Password *</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6+ chars (Upper, Lower, Special)"
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                required
              />
            </div>
            {/* Live Password Strength Indicator */}
            {password.length > 0 && (
              <div className="grid grid-cols-2 gap-1 mt-2 text-[11px]">
                <div className={`flex items-center gap-1 ${password.length >= 6 ? 'text-[#10B981]' : 'text-[#64748B]'}`}>
                  <span>{password.length >= 6 ? '✓' : '•'} 6+ characters</span>
                </div>
                <div className={`flex items-center gap-1 ${/[A-Z]/.test(password) ? 'text-[#10B981]' : 'text-[#64748B]'}`}>
                  <span>{/[A-Z]/.test(password) ? '✓' : '•'} Uppercase (A-Z)</span>
                </div>
                <div className={`flex items-center gap-1 ${/[a-z]/.test(password) ? 'text-[#10B981]' : 'text-[#64748B]'}`}>
                  <span>{/[a-z]/.test(password) ? '✓' : '•'} Lowercase (a-z)</span>
                </div>
                <div className={`flex items-center gap-1 ${/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password) ? 'text-[#10B981]' : 'text-[#64748B]'}`}>
                  <span>{/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password) ? '✓' : '•'} Special (!@#$)</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-bold text-sm cursor-pointer shadow-lg shadow-[#00E5FF]/20 hover:opacity-95 transition flex items-center justify-center gap-2 mt-2"
          >
            {loading ? 'Creating account in MongoDB...' : 'Register & Enter Chatter'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-3 border-t border-[#1E2430] text-center">
          <p className="text-xs text-[#94A3B8]">
            Already have an account?{' '}
            <button
              onClick={() => onNavigate('login')}
              className="text-[#00E5FF] font-semibold hover:underline cursor-pointer"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
