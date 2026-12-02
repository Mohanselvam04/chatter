import { API_BASE } from './api';

// Password reset helpers adapted from Student_Libary authService
export const verifyResetCode = async ({ oobCode, code, token, username, email }) => {
  const res = await fetch(`${API_BASE}/auth/verify-reset-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oobCode, code, token, username, email })
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || json.message || 'The password reset link is invalid or has expired.');
  }
  return json;
};

export const confirmResetPassword = async ({ oobCode, code, token, username, email, newPassword }) => {
  const res = await fetch(`${API_BASE}/auth/confirm-reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oobCode, code, token, username, email, newPassword })
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || json.message || 'Failed to reset password');
  }
  return json;
};
