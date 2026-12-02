import React, { useState } from 'react';
import { Send, User, Mail, Sparkles, KeyRound, UserPlus, ArrowRight, ShieldCheck, ExternalLink, RefreshCw, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const AVATAR_COLORS = ['#00E5FF', '#6366F1', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

export default function RegisterPage({ onNavigate }) {
  const { register, verifyRegistrationOtp, resendRegistrationOtp } = useAuth();
  const [step, setStep] = useState('register'); // 'register' | 'otp'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatarColor, setAvatarColor] = useState('#00E5FF');
  const [otp, setOtp] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 1: Submit Registration -> Dispatches 6-digit OTP via Email & Cloudflare R2
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all required fields including a valid email.');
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
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await register({
        username: username.trim(),
        email: email.trim(),
        displayName: displayName.trim() || username.trim(),
        password,
        avatarColor
      });

      if (res.requiresOtp) {
        setStep('otp');
        setPreviewUrl(res.previewUrl || '');
        setInfoMessage(`Authentication OTP sent to ${res.email}. Enter the 6-digit code below.`);
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Username or email may already be taken.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify 6-digit OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp.trim()) {
      setError('Please enter the 6-digit authentication code.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await verifyRegistrationOtp({
        username: username.trim(),
        email: email.trim(),
        otp: otp.trim()
      });
      // User is set in AuthContext; App.jsx will automatically route to ChatPage
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the 6-digit code and try again.');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await resendRegistrationOtp({
        username: username.trim(),
        email: email.trim()
      });
      setInfoMessage(res.message || 'A new 6-digit OTP has been sent to your email.');
      if (res.previewUrl) setPreviewUrl(res.previewUrl);
    } catch (err) {
      setError(err.message || 'Failed to resend code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ===================== OTP VERIFICATION STEP =====================
  if (step === 'otp') {
    return (
      <div className="min-h-screen w-screen bg-[#0B0E14] text-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-[#151921] border border-[#1E2430] rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#00E5FF] to-[#6366F1] flex items-center justify-center mx-auto shadow-lg shadow-[#00E5FF]/20">
              <ShieldCheck className="w-8 h-8 text-[#0B0E14]" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              Verify Your Email
            </h1>
            <p className="text-xs text-[#94A3B8]">
              We sent a 6-digit code to <strong className="text-white">{email}</strong>
            </p>
          </div>

          {infoMessage && (
            <div className="p-3.5 rounded-2xl bg-[#00E5FF]/10 border border-[#00E5FF]/30 text-[#00E5FF] text-xs text-center font-medium">
              {infoMessage}
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs text-center font-medium">
              {error}
            </div>
          )}

          {/* Ethereal Mail Preview */}
          {previewUrl && (
            <div className="p-3 rounded-2xl bg-[#1E2430]/70 border border-[#00E5FF]/20 flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">Test Inbox:</span>
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#00E5FF] hover:underline font-semibold flex items-center gap-1"
              >
                Open Verification Email <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5 text-center">
                Enter 6-Digit Authentication Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="• • • • • •"
                className="w-full bg-[#0B0E14] border-2 border-[#1E2430] focus:border-[#00E5FF] rounded-2xl py-3 text-center text-2xl font-bold tracking-[0.5em] text-[#00E5FF] focus:outline-none transition font-mono"
                required
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-bold text-sm cursor-pointer shadow-lg shadow-[#00E5FF]/20 hover:opacity-95 transition disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? 'Verifying...' : 'Verify & Enter Chatter'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center justify-between pt-2 border-t border-[#1E2430] text-xs text-[#94A3B8]">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={loading}
              className="flex items-center gap-1 text-[#00E5FF] hover:underline font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Resend Code
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('register');
                setError('');
                setInfoMessage('');
              }}
              className="flex items-center gap-1 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Change Details
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===================== REGISTRATION FORM STEP =====================
  return (
    <div className="min-h-screen w-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl" />
      <div className="relative bg-[#131826]/95 backdrop-blur-xl border border-indigo-500/25 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/30">
            <Send className="w-8 h-8 text-white -rotate-12 translate-x-0.5" />
          </div>
          <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent flex items-center justify-center gap-2">
            Create Account
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Instant Email OTP Verification • Chatter Cloud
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
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Email Address * (for authentication OTP)</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. rajith@example.com"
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
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Password *</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-indigo-400 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6+ chars (Upper, Lower, Special)"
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
            {loading ? 'Sending Verification OTP...' : 'Send OTP & Register'}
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
