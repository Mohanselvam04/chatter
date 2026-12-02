import React, { useState } from 'react';
import { Send, User, KeyRound, LogIn, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage({ onNavigate }) {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen w-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient Colorful Glows */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-3xl" />

      <div className="relative bg-[#131826]/95 backdrop-blur-xl border border-indigo-500/25 rounded-3xl p-8 max-w-md w-full shadow-2xl shadow-indigo-500/10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/30">
            <Send className="w-8 h-8 text-white -rotate-12 translate-x-0.5" />
          </div>
          <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
            Chatter
          </h1>
          <p className="text-xs text-[#94A3B8] flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            Fast Messaging, Media &amp; HD Network Calls
          </p>
        </div>

        {/* Tab switch */}
        <div className="grid grid-cols-2 bg-[#0B0F1A] p-1.5 rounded-2xl border border-indigo-500/20">
          <button
            type="button"
            className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-gradient-to-r from-cyan-400 to-indigo-500 text-white shadow-md"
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
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Username or Registered Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. rajith or rajith@gmail.com"
                className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white transition"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-medium text-[#CBD5E1]">Password</label>
              <button
                type="button"
                onClick={() => onNavigate('forgot-password')}
                className="text-xs text-cyan-400 hover:text-fuchsia-400 hover:underline font-semibold cursor-pointer transition"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-indigo-400 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl pl-10 pr-11 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white transition"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-2.5 text-[#94A3B8] hover:text-cyan-400 cursor-pointer transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-sm cursor-pointer shadow-lg shadow-cyan-500/25 hover:opacity-95 transition flex items-center justify-center gap-2"
          >
            {loading ? 'Signing in...' : 'Sign In to Chatter'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-3 border-t border-indigo-500/20 text-center">
          <p className="text-xs text-[#94A3B8]">
            Don&apos;t have an account yet?{' '}
            <button
              onClick={() => onNavigate('register')}
              className="text-cyan-400 font-semibold hover:underline cursor-pointer"
            >
              Register here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
