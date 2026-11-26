import React, { useState } from 'react';
import { Send, User, KeyRound, LogIn, ArrowRight, ShieldCheck, Cloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage({ onNavigate }) {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter your username and password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message || 'Login failed. Please verify credentials.');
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
            Chatter
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Telegram-Inspired Messenger • MongoDB & Cloudflare R2
          </p>
        </div>

        {/* Tab switch */}
        <div className="grid grid-cols-2 bg-[#0B0E14] p-1.5 rounded-2xl border border-[#1E2430]">
          <button
            type="button"
            className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-[#00E5FF] text-[#0B0E14]"
          >
            <LogIn className="w-3.5 h-3.5" /> Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 text-[#94A3B8] hover:text-white cursor-pointer transition"
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Username or Registered Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. rajith or rajith@example.com"
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-medium text-[#94A3B8]">Password</label>
              <button
                type="button"
                onClick={() => onNavigate('forgot-password')}
                className="text-xs text-[#00E5FF] hover:underline font-semibold cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-bold text-sm cursor-pointer shadow-lg shadow-[#00E5FF]/20 hover:opacity-95 transition flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating with MongoDB...' : 'Sign In to Chatter'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-3 border-t border-[#1E2430] text-center">
          <p className="text-xs text-[#94A3B8]">
            Don't have an account yet?{' '}
            <button
              onClick={() => onNavigate('register')}
              className="text-[#00E5FF] font-semibold hover:underline cursor-pointer"
            >
              Register here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
