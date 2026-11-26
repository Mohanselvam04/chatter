import React, { useState } from 'react';
import { Mail, KeyRound, CheckCircle, ArrowLeft, ArrowRight, ExternalLink, Cloud } from 'lucide-react';
import { authApi } from '../services/api';

export default function ForgotPasswordPage({ onNavigate }) {
  const [step, setStep] = useState('request'); // 'request' | 'reset'
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 1: Request Password Reset Email via Cloudflare R2 & Nodemailer
  const handleRequestCode = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your username or registered email address.');
      return;
    }

    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data = await authApi.forgotPassword(identifier.trim());
      setStep('reset');
      setSuccess(`Password reset email sent to ${data.email || identifier}! Please check your inbox.`);
      setPreviewUrl(data.emailPreviewUrl || '');
      if (data.resetCode) {
        setCode(data.resetCode);
      }
    } catch (err) {
      setError(err.message || 'Account not found. Please check username or email.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify 6-digit Code & Update Password in MongoDB via Cloudflare Verification
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!code.trim() || !newPassword.trim()) {
      setError('Please enter the 6-digit code and a new password.');
      return;
    }
    const hasMinLength = newPassword.length >= 6;
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(newPassword);

    if (!hasMinLength || !hasUpper || !hasLower || !hasSpecial) {
      setError('New password must be at least 6 combined characters, containing uppercase (A-Z), lowercase (a-z), and a special character (!@#$).');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data = await authApi.resetPassword({
        username: identifier.trim(),
        code: code.trim(),
        newPassword
      });
      setSuccess(data.message || 'Password reset successfully! You can now sign in.');
      setTimeout(() => {
        onNavigate('login');
      }, 2000);
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the 6-digit code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#0B0E14] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="bg-[#151921] border border-[#1E2430] rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#00E5FF] to-[#6366F1] flex items-center justify-center mx-auto shadow-lg shadow-[#00E5FF]/20">
            <Mail className="w-7 h-7 text-[#0B0E14]" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">
            {step === 'request' ? 'Password Recovery' : 'Enter Verification Code'}
          </h1>
          <p className="text-xs text-[#94A3B8] flex items-center justify-center gap-1">
            <Cloud className="w-3.5 h-3.5 text-[#00E5FF]" /> Cloudflare R2 Verified • Email Dispatch
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs text-center font-medium">
            {error}
          </div>
        )}

        {success && (
          <div className="p-3.5 rounded-2xl bg-[#00E5FF]/15 border border-[#00E5FF]/30 text-[#00E5FF] text-xs text-center font-medium space-y-1">
            <div>{success}</div>
            {previewUrl && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 underline text-[11px] text-white hover:text-[#00E5FF] mt-1"
              >
                <span>Open Sent Email in Test Inbox</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Enter your registered username or email address. We will dispatch a 6-digit verification code to your email, verified through Cloudflare R2 security storage.
            </p>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Username or Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. rajith or rajith@example.com"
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
              {loading ? 'Dispatching Email via Cloudflare...' : 'Send Recovery Email'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Check your email for the 6-digit code. Enter it below along with your new password.
            </p>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#94A3B8]">
                  6-Digit Recovery Code
                </label>
                {code && (
                  <span className="text-[11px] text-[#00E5FF] font-medium bg-[#00E5FF]/10 px-2 py-0.5 rounded-full">
                    Auto-filled from security service
                  </span>
                )}
              </div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                maxLength={6}
                className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl px-4 py-2.5 text-center text-lg font-mono tracking-widest focus:outline-none focus:border-[#00E5FF] text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                New Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="•••••••• (min 6 characters)"
                  className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#0B0E14] border border-[#1E2430] rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00E5FF] text-white"
                  required
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="py-2.5 px-4 rounded-2xl bg-[#1E2430] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] text-[#0B0E14] font-bold text-sm cursor-pointer shadow-lg shadow-[#00E5FF]/20 hover:opacity-95 transition flex items-center justify-center gap-2"
              >
                {loading ? 'Verifying with Cloudflare...' : 'Update Password'}
                <CheckCircle className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <div className="pt-3 border-t border-[#1E2430] text-center">
          <button
            onClick={() => onNavigate('login')}
            className="text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
