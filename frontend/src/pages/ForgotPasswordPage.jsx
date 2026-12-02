import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Check,
  X,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  ShieldCheck,
  KeyRound
} from 'lucide-react';
import { authApi } from '../services/api';
import { verifyResetCode, confirmResetPassword } from '../services/authService';

const validatePassword = (password) => ({
  length: password.length >= 6,
  upper: /[A-Z]/.test(password),
  lower: /[a-z]/.test(password),
  special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)
});

const isPasswordStrong = (password) => {
  const checks = validatePassword(password);
  return checks.length && checks.upper && checks.lower && checks.special;
};

// Adapted from Student_Libary's ResetPassword.jsx + Firebase Password Reset flow
export default function ForgotPasswordPage({ onNavigate }) {
  const params = new URLSearchParams(window.location.search);
  const urlOobCode = params.get('oobCode') || '';
  const urlCode = params.get('code') || '';
  const urlToken = params.get('token') || '';
  const urlUsername = params.get('username') || '';
  const urlEmail = params.get('email') || '';
  const hasUrlResetToken = Boolean(urlOobCode || urlCode || urlToken);

  const [step, setStep] = useState(hasUrlResetToken ? 'verifying' : 'request');
  const [identifier, setIdentifier] = useState(urlEmail || urlUsername || '');
  const [verifiedEmail, setVerifiedEmail] = useState(urlEmail || '');
  const [verifiedUsername, setVerifiedUsername] = useState(urlUsername || '');
  const [code, setCode] = useState(urlCode || urlToken || '');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!hasUrlResetToken) return;

    let cancelled = false;
    const checkCode = async () => {
      try {
        const res = await verifyResetCode({
          oobCode: urlOobCode || undefined,
          code: urlCode || undefined,
          token: urlToken || undefined,
          username: urlUsername || undefined,
          email: urlEmail || undefined
        });
        if (cancelled) return;
        setVerifiedEmail(res.email || urlEmail || '');
        setVerifiedUsername(res.username || urlUsername || '');
        setStep('reset');
      } catch (err) {
        if (cancelled) return;
        setError(err.message || 'The password reset link is invalid or has expired.');
        setStep('invalid');
      }
    };

    checkCode();
    return () => {
      cancelled = true;
    };
  }, [hasUrlResetToken, urlOobCode, urlCode, urlToken, urlUsername, urlEmail]);

  const handleBackToLogin = () => {
    try {
      if (window.location.search || window.location.pathname !== '/') {
        window.history.replaceState({}, document.title, '/');
      }
    } catch (_e) {}
    if (onNavigate) onNavigate('login');
  };

  // Step 1: Request Password Reset Email (Firebase Auth + Email Recovery)
  const handleRequestLink = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your registered email address or username.');
      return;
    }

    setError('');
    setSuccess('');
    setPreviewUrl('');
    setLoading(true);
    try {
      const data = await authApi.forgotPassword(identifier.trim());
      setVerifiedEmail(data.email || '');
      setVerifiedUsername(data.username || '');
      setPreviewUrl(data.emailPreviewUrl || '');
      setSuccess(
        data.firebaseEmailSent
          ? `Password reset email sent to ${data.email}! Please check your Gmail/email Inbox and Spam/Junk folder.`
          : `Password reset email dispatched to ${data.email || identifier}! Check your inbox or click the link below.`
      );
    } catch (err) {
      setError(err.message || 'No account found with that email address or username.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Confirm New Password
  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!urlOobCode && !code.trim()) {
      setError('Please enter the 6-digit recovery code sent to your email.');
      return;
    }
    if (!isPasswordStrong(password)) {
      setError('Password must be 6+ characters and include uppercase, lowercase, and a special character.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const data = await confirmResetPassword({
        oobCode: urlOobCode || undefined,
        code: code.trim() || undefined,
        token: urlToken || undefined,
        username: verifiedUsername || identifier.trim() || undefined,
        email: verifiedEmail || identifier.trim() || undefined,
        newPassword: password
      });
      setSuccess(data.message || 'Password reset successful! Redirecting to sign in...');
      setTimeout(() => {
        handleBackToLogin();
      }, 1800);
    } catch (err) {
      setError(err.message || 'Failed to reset password. Please check your code or link.');
    } finally {
      setLoading(false);
    }
  };

  const passwordChecks = validatePassword(password);

  if (step === 'verifying') {
    return (
      <div className="min-h-screen w-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-cyan-400/20 border-t-cyan-400 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#94A3B8]">Verifying reset link...</p>
        </div>
      </div>
    );
  }

  if (step === 'invalid') {
    return (
      <div className="min-h-screen w-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-[#131826] border border-indigo-500/25 rounded-3xl p-8 max-w-md w-full shadow-2xl text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8 text-rose-400" />
          </div>
          <h2 className="text-2xl font-bold text-white">Link Invalid or Expired</h2>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {error || 'The password reset link is invalid or has expired. Please request a new password reset link.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setError('');
                setCode('');
                setStep('request');
              }}
              className="flex-1 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-sm cursor-pointer hover:opacity-95 transition"
            >
              Request New Link
            </button>
            <button
              type="button"
              onClick={handleBackToLogin}
              className="py-2.5 px-4 rounded-2xl bg-[#1E2430] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-3xl" />

      <div className="relative bg-[#131826]/95 backdrop-blur-xl border border-indigo-500/25 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/25">
            {step === 'request' ? (
              <Mail className="w-7 h-7 text-white" />
            ) : (
              <Lock className="w-7 h-7 text-white" />
            )}
          </div>
          <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
            {step === 'request' ? 'Reset Password' : 'New Password'}
          </h1>
          <p className="text-xs text-[#94A3B8] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            {step === 'request'
              ? 'Fast & Secure Account Recovery'
              : verifiedEmail
                ? `Set a new password for ${verifiedEmail}`
                : 'Enter your recovery code and choose a new password'}
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs text-center font-medium">
            {error}
          </div>
        )}

        {success && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs text-center font-medium space-y-2">
            <div>{success}</div>
            {previewUrl && (
              <div>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline text-xs text-cyan-300 hover:text-white"
                >
                  <span>Open Email Preview</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestLink} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Enter your registered email address or username and we&apos;ll send a password recovery link straight to your inbox.
            </p>

            <div>
              <label htmlFor="forgot-identifier" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Email Address or Username
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3" />
                <input
                  id="forgot-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@gmail.com or username"
                  className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-sm cursor-pointer shadow-lg shadow-cyan-500/25 hover:opacity-95 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? 'Sending Reset Email...' : 'Send Recovery Link'}
              <ArrowRight className="w-4 h-4" />
            </button>

            {success && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setSuccess('');
                  setStep('reset');
                }}
                className="w-full py-2.5 rounded-2xl bg-[#1E2430] hover:bg-[#273040] text-xs font-semibold text-cyan-400 cursor-pointer transition"
              >
                Have a 6-digit code? Enter New Password
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            {!urlOobCode && !hasUrlResetToken && (
              <div>
                <label htmlFor="reset-code" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  6-Digit Verification Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3" />
                  <input
                    id="reset-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    maxLength={6}
                    className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl pl-10 pr-4 py-2.5 text-sm font-mono tracking-widest focus:outline-none focus:border-cyan-400 text-white"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="new-password" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-indigo-400 absolute left-3.5 top-3" />
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="New strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl pl-10 pr-11 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-2.5 text-[#94A3B8] hover:text-cyan-400 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-new-password" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-indigo-400 absolute left-3.5 top-3" />
                <input
                  id="confirm-new-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-[#0B0F1A] border border-indigo-500/25 rounded-2xl pl-10 pr-11 py-2.5 text-sm focus:outline-none focus:border-cyan-400 text-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3.5 top-2.5 text-[#94A3B8] hover:text-cyan-400 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Live Password Validation Checklist */}
            <div className="grid gap-1.5 text-[11px] bg-[#0B0F1A]/80 border border-indigo-500/20 rounded-2xl p-3">
              <div className={`flex items-center gap-2 ${passwordChecks.length ? 'text-emerald-400' : 'text-[#94A3B8]'}`}>
                {passwordChecks.length ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                At least 6 characters
              </div>
              <div className={`flex items-center gap-2 ${passwordChecks.upper ? 'text-emerald-400' : 'text-[#94A3B8]'}`}>
                {passwordChecks.upper ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                One uppercase letter (A-Z)
              </div>
              <div className={`flex items-center gap-2 ${passwordChecks.lower ? 'text-emerald-400' : 'text-[#94A3B8]'}`}>
                {passwordChecks.lower ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                One lowercase letter (a-z)
              </div>
              <div className={`flex items-center gap-2 ${passwordChecks.special ? 'text-emerald-400' : 'text-[#94A3B8]'}`}>
                {passwordChecks.special ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                One special character (!@#$...)
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              {!hasUrlResetToken && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep('request');
                  }}
                  className="py-2.5 px-4 rounded-2xl bg-[#1E2430] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Back
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-sm cursor-pointer shadow-lg shadow-cyan-500/25 hover:opacity-95 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? 'Updating password...' : 'Reset Password'}
                <CheckCircle className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <div className="pt-3 border-t border-indigo-500/20 text-center">
          <button
            type="button"
            onClick={handleBackToLogin}
            className="text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
