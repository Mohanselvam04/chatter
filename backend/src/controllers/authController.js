import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { SystemSetting } from '../models/SystemSetting.js';
import {
  savePasswordResetToCloudflare,
  getPasswordResetFromCloudflare,
  deletePasswordResetFromCloudflare,
  saveRegistrationOtpToCloudflare,
  getRegistrationOtpFromCloudflare,
  deleteRegistrationOtpFromCloudflare
} from '../services/cloudflareService.js';
import { sendPasswordResetEmail, sendRegistrationOtpEmail } from '../config/mailer.js';
import { validatePassword } from '../utils/validators.js';

const JWT_SECRET = process.env.JWT_SECRET || 'chatter_super_secret_jwt_key_2026';
const FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyBfxXLZ27h-bTm_KbBJV6lD7MpIYkMWRf4';

// Helper: Ensure user exists in Firebase Auth so Firebase password reset emails work reliably
async function ensureFirebaseUser(email, password) {
  if (!email) return;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.toLowerCase().trim(),
        password: password || crypto.randomBytes(16).toString('hex') + 'Aa1!',
        returnSecureToken: false
      })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.error?.message !== 'EMAIL_EXISTS') {
        console.warn('[Firebase Auth Sync] Notice:', data.error?.message || 'Unable to sync user');
      }
    }
  } catch (err) {
    console.warn('[Firebase Auth Sync] Network warning:', err.message);
  }
}

async function verifyFirebasePassword(email, password) {
  if (!email || !password) return false;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.toLowerCase().trim(),
        password,
        returnSecureToken: false
      })
    });
    return res.ok;
  } catch (_err) {
    return false;
  }
}

// 1. Register User in MongoDB Chatter collection with Authentication OTP
export async function register(req, res) {
  try {
    const { username, email, displayName, name, password, avatarColor, bio } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, valid email address, and password are required' });
    }

    // Password validation: 6+ combined chars, 1 uppercase, 1 lowercase, 1 special character
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const userDisplayName = displayName?.trim() || name?.trim() || cleanUsername;

    const existingUser = await User.findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }]
    });

    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    if (existingUser) {
      // If user exists and is already verified, return conflict
      if (existingUser.isEmailVerified !== false) {
        return res.status(409).json({ error: 'Username or email already exists in MongoDB.' });
      }
      // If user exists but is pending email verification, update password & new OTP
      existingUser.passwordHash = passwordHash;
      existingUser.displayName = userDisplayName;
      existingUser.name = userDisplayName;
      existingUser.avatarColor = avatarColor || existingUser.avatarColor;
      existingUser.bio = bio || existingUser.bio;
      existingUser.emailVerificationOtp = otp;
      existingUser.emailVerificationExpires = expiresAt;
      user = await existingUser.save();
    } else {
      user = await User.create({
        username: cleanUsername,
        email: cleanEmail,
        name: userDisplayName,
        displayName: userDisplayName,
        passwordHash,
        role: 'user',
        avatarColor: avatarColor || '#00E5FF',
        bio: bio || 'Hey there! I am using Chatter.',
        status: 'offline',
        isEmailVerified: false,
        emailVerificationOtp: otp,
        emailVerificationExpires: expiresAt
      });
    }

    // Store in Cloudflare R2
    await saveRegistrationOtpToCloudflare(cleanEmail, {
      username: cleanUsername,
      email: cleanEmail,
      otp,
      expiresAt: expiresAt.toISOString(),
      requestedAt: new Date().toISOString()
    });

    // Send real email with 6-digit OTP
    const emailResult = await sendRegistrationOtpEmail({
      to: cleanEmail,
      username: userDisplayName,
      otp
    });

    console.log(`[Chatter Auth] ✉️ Registration OTP dispatched to: ${cleanEmail} (Code: ${otp})`);

    res.status(200).json({
      success: true,
      requiresOtp: true,
      email: cleanEmail,
      username: cleanUsername,
      message: `Authentication OTP dispatched to ${cleanEmail}. Enter code to activate account.`,
      previewUrl: emailResult.previewUrl || null,
      storage: 'Cloudflare R2 (student-lib/chatter)'
    });
  } catch (err) {
    console.error('[Chatter Auth] Registration error:', err);
    res.status(500).json({ error: err.message });
  }
}

// 1b. Verify Registration OTP -> Activates User & Issues JWT
export async function verifyRegistrationOtp(req, res) {
  try {
    const { username, email, identifier, otp } = req.body;
    const query = (email || username || identifier || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!query || !cleanOtp) {
      return res.status(400).json({ error: 'Email or Username and 6-digit OTP are required' });
    }

    const user = await User.findOne({
      $or: [{ username: query }, { email: query }]
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    let isMatch = false;

    // Check Cloudflare R2 OTP first
    const cfOtpRecord = await getRegistrationOtpFromCloudflare(user.email);
    if (cfOtpRecord && new Date(cfOtpRecord.expiresAt) > new Date()) {
      if (cfOtpRecord.otp === cleanOtp) {
        isMatch = true;
      }
    }

    // Fallback check against MongoDB
    if (!isMatch && user.emailVerificationOtp === cleanOtp) {
      if (!user.emailVerificationExpires || new Date(user.emailVerificationExpires) > new Date()) {
        isMatch = true;
      }
    }

    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid or expired 6-digit verification code.' });
    }

    // Activate user
    user.isEmailVerified = true;
    user.emailVerificationOtp = null;
    user.emailVerificationExpires = null;
    user.status = 'online';
    user.lastSeen = new Date();
    await user.save();

    // Ensure user is provisioned in Firebase Auth for password reset emails
    ensureFirebaseUser(user.email);

    // Invalidate from Cloudflare R2
    await deleteRegistrationOtpFromCloudflare(user.email);

    console.log(`[Chatter Auth] ✅ User verified and activated: ${user.username} (${user.email})`);

    const token = jwt.sign({ id: user._id, username: user.username, email: user.email }, JWT_SECRET, {
      expiresIn: '30d'
    });

    res.json({
      success: true,
      message: 'Account verified successfully! Welcome to Chatter.',
      token,
      user: {
        id: user._id.toString(),
        username: user.username,
        name: user.name,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        avatarColor: user.avatarColor,
        bio: user.bio,
        status: user.status
      }
    });
  } catch (err) {
    console.error('[Chatter Auth] OTP verification error:', err);
    res.status(500).json({ error: err.message });
  }
}

// 1c. Resend Registration OTP
export async function resendRegistrationOtp(req, res) {
  try {
    const { username, email, identifier } = req.body;
    const query = (email || username || identifier || '').trim().toLowerCase();

    if (!query) {
      return res.status(400).json({ error: 'Email or Username is required to resend OTP' });
    }

    const user = await User.findOne({
      $or: [{ username: query }, { email: query }]
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    user.emailVerificationOtp = otp;
    user.emailVerificationExpires = expiresAt;
    await user.save();

    await saveRegistrationOtpToCloudflare(user.email, {
      username: user.username,
      email: user.email,
      otp,
      expiresAt: expiresAt.toISOString(),
      requestedAt: new Date().toISOString()
    });

    const emailResult = await sendRegistrationOtpEmail({
      to: user.email,
      username: user.displayName || user.username,
      otp
    });

    res.json({
      success: true,
      message: `A new 6-digit authentication code has been sent to ${user.email}.`,
      previewUrl: emailResult.previewUrl || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 2. Login User by Username OR Email (Mail ID)
export async function login(req, res) {
  try {
    const identifier = (req.body.username || req.body.email || req.body.identifier || '').trim().toLowerCase();
    const { password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username or Email and password are required' });
    }

    const user = await User.findOne({
      $or: [{ username: identifier }, { email: identifier }]
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      // Fallback: if user reset password via Firebase hosted email link, verify with Firebase and sync hash
      const firebaseMatched = await verifyFirebasePassword(user.email, password);
      if (firebaseMatched) {
        user.passwordHash = await bcrypt.hash(password, 10);
      } else {
        return res.status(401).json({ error: 'Invalid username or password' });
      }
    } else if (user.email) {
      // Ensure existing MongoDB user is also provisioned in Firebase Auth
      ensureFirebaseUser(user.email, password);
    }

    // Require email verification if pending OTP
    if (user.isEmailVerified === false && user.emailVerificationOtp) {
      return res.status(403).json({
        error: 'Please verify your email address before logging in.',
        requiresOtp: true,
        email: user.email,
        username: user.username
      });
    }

    user.status = 'online';
    user.lastSeen = new Date();
    await user.save();

    console.log(`[Chatter Auth] 👤 User logged in: ${user.username} | Email: ${user.email}`);

    const token = jwt.sign({ id: user._id, username: user.username, email: user.email }, JWT_SECRET, {
      expiresIn: '30d'
    });

    res.json({
      token,
      user: {
        id: user._id.toString(),
        username: user.username,
        name: user.name || user.displayName,
        displayName: user.displayName || user.name || user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        avatarColor: user.avatarColor,
        bio: user.bio,
        status: user.status
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 2b. Lookup / Fetch User Details by Username or Email (Mail ID)
export async function lookupUser(req, res) {
  try {
    const query = (req.params.identifier || req.query.query || req.body.username || req.body.email || '').trim().toLowerCase();
    if (!query) {
      return res.status(400).json({ error: 'Username or email query is required' });
    }

    const user = await User.findOne({
      $or: [{ username: query }, { email: query }]
    }).select('-password -passwordHash -resetPasswordToken -resetPasswordExpires');

    if (!user) {
      return res.status(404).json({ error: 'User not found with provided username or email' });
    }

    res.json({
      id: user._id.toString(),
      username: user.username,
      name: user.name || user.displayName,
      displayName: user.displayName || user.name || user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      avatarColor: user.avatarColor,
      bio: user.bio,
      status: user.status,
      lastSeen: user.lastSeen
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 3. Forgot Password -> Sends actual Email & stores reset code in Cloudflare R2
export async function forgotPassword(req, res) {
  try {
    const { username, email } = req.body;
    const identifier = (username || email || '').trim().toLowerCase();

    if (!identifier) {
      return res.status(400).json({ error: 'Please enter your registered email address or username.' });
    }

    const user = await User.findOne({
      $or: [{ username: identifier }, { email: identifier }]
    });

    if (!user) {
      return res.status(404).json({ error: 'This email account or username does not exist in our database. Please check and try again.' });
    }

    // Generate 6-digit OTP code & token
    const otp = crypto.randomInt(100000, 1000000).toString();
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

    // 1. Store in Cloudflare R2 (student-lib/chatter/auth/resets/{username}.json)
    const resetStored = await savePasswordResetToCloudflare(user.username, {
      username: user.username,
      email: user.email,
      otp,
      token,
      expiresAt: expiresAt.toISOString(),
      requestedAt: new Date().toISOString()
    });

    if (!resetStored) {
      return res.status(503).json({ error: 'Password recovery storage is temporarily unavailable. Please try again.' });
    }

    // 2. Persist on MongoDB User document
    user.resetPasswordToken = otp;
    user.resetPasswordExpires = expiresAt;
    await user.save();

    // 3. Provision in Firebase Auth if needed & send Firebase + Nodemailer recovery email
    await ensureFirebaseUser(user.email);

    const clientUrl = process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
    const resetLink = `${clientUrl}/?view=forgot-password&code=${otp}&token=${token}&username=${encodeURIComponent(user.username)}&email=${encodeURIComponent(user.email)}`;

    // Dispatch real email via Firebase Auth Identity Toolkit (arrives in real Gmail/email inbox)
    let firebaseEmailSent = false;
    try {
      const fbRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'PASSWORD_RESET',
          email: user.email,
          continueUrl: `${clientUrl}/reset-password`,
          canHandleCodeInApp: true
        })
      });
      if (fbRes.ok) {
        firebaseEmailSent = true;
        console.log(`[Chatter Auth] 🔥 Firebase password reset email dispatched to: ${user.email}`);
      } else {
        const fbErr = await fbRes.json().catch(() => ({}));
        console.warn('[Chatter Auth] Firebase sendOobCode notice:', fbErr.error?.message);
      }
    } catch (fbNetErr) {
      console.warn('[Chatter Auth] Firebase sendOobCode error:', fbNetErr.message);
    }

    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      username: user.displayName || user.username,
      resetCode: otp,
      resetLink
    });

    if (!emailResult.success && !firebaseEmailSent) {
      await deletePasswordResetFromCloudflare(user.username);
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      return res.status(502).json({ error: 'Unable to dispatch the password recovery email. Please try again later.' });
    }

    res.json({
      success: true,
      firebaseEmailSent,
      message: firebaseEmailSent
        ? `Password reset email sent to ${user.email}. Please check your Inbox and Spam/Junk folder.`
        : `Password reset email dispatched to ${user.email}. Please check your inbox.`,
      email: user.email,
      username: user.username,
      resetCode: otp,
      emailPreviewUrl: emailResult.previewUrl || null
    });
  } catch (err) {
    console.error('[Chatter Auth] Forgot password error:', err);
    res.status(500).json({ error: err.message });
  }
}

// 4. Reset Password with Code -> Verified via Cloudflare R2 & Updates MongoDB
export async function resetPassword(req, res) {
  try {
    const { username, email, identifier, code, newPassword } = req.body;
    const query = (username || email || identifier || '').trim().toLowerCase();

    if (!query || !code || !newPassword) {
      return res.status(400).json({ error: 'Username or email, 6-digit code, and new password are required' });
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const user = await User.findOne({
      $or: [{ username: query }, { email: query }]
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    // 1. Verify against Cloudflare R2
    let verified = false;
    const cfReset = await getPasswordResetFromCloudflare(user.username);

    if (cfReset) {
      const isExpired = new Date(cfReset.expiresAt) < new Date();
      if (!isExpired && (cfReset.otp === code.trim() || cfReset.token === code.trim())) {
        verified = true;
      }
    }

    // 2. Fallback check against MongoDB reset token
    if (!verified && user.resetPasswordToken === code.trim()) {
      if (!user.resetPasswordExpires || new Date(user.resetPasswordExpires) > new Date()) {
        verified = true;
      }
    }

    if (!verified) {
      return res.status(400).json({
        error: 'Invalid or expired 6-digit code. Please request a new code.'
      });
    }

    // 3. Update password in MongoDB Chatter collection
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    // 4. Invalidate/Delete from Cloudflare R2
    await deletePasswordResetFromCloudflare(user.username);

    console.log(`[Chatter Auth] 🔑 Password updated in MongoDB for user: ${user.username}`);

    res.json({
      success: true,
      message: 'Password has been reset successfully via Cloudflare verification. You can now log in.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 5. Get current authenticated user profile
export async function getMe(req, res) {
  try {
    const user = await User.findById(req.user.id, '-passwordHash -resetPasswordToken -resetPasswordExpires');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 6. List all Chatter users from MongoDB
export async function listUsers(_req, res) {
  try {
    const users = await User.find({}, 'username email displayName avatarColor bio status lastSeen createdAt role').limit(50);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 7. Firebase Auth Token Verification
async function verifyFirebaseToken(idToken) {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken })
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || 'Failed to verify Firebase token');
  }
  const data = await response.json();
  if (!data.users || data.users.length === 0) {
    throw new Error('No user found for this token');
  }
  return data.users[0];
}

// 8. Firebase Login (Student_Libary specification)
export async function firebaseLogin(req, res) {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ message: 'Firebase idToken required' });

    const firebaseUser = await verifyFirebaseToken(idToken);
    const email = firebaseUser.email?.toLowerCase().trim();

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not registered in database. Please create an account.' });
    }

    const token = jwt.sign({ id: user._id, username: user.username, role: user.role }, JWT_SECRET, {
      expiresIn: '30d'
    });
    return res.status(200).json({ user, token });
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Firebase login failed' });
  }
}

// 9. Firebase Register (Student_Libary specification)
export async function firebaseRegister(req, res) {
  try {
    const { idToken, name, role } = req.body;
    if (!idToken || !name) return res.status(400).json({ message: 'idToken and name are required' });

    const firebaseUser = await verifyFirebaseToken(idToken);
    const email = firebaseUser.email?.toLowerCase().trim();

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'User already exists in database' });

    const randomPassword = crypto.randomBytes(16).toString('hex');
    const passwordHash = await bcrypt.hash(randomPassword, 10);
    const username = email.split('@')[0] + '_' + Date.now().toString().slice(-4);

    const user = await User.create({
      username,
      name,
      displayName: name,
      email,
      password: randomPassword,
      passwordHash,
      role: role || 'student',
      status: 'online'
    });

    const token = jwt.sign({ id: user._id, username: user.username, role: user.role }, JWT_SECRET, {
      expiresIn: '30d'
    });

    return res.status(201).json({ user, token });
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Firebase registration failed' });
  }
}

// 10. Verify Reset Code (Firebase & Cloudflare verification)
export async function verifyResetCode(req, res) {
  try {
    const { oobCode, code, token, username, email } = req.body;
    if (oobCode) {
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=${FIREBASE_API_KEY}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oobCode })
      });
      if (response.ok) {
        const data = await response.json();
        return res.status(200).json({ email: data.email, requestType: data.requestType, verified: true });
      }
    }

    const providedCode = (code || token || '').trim();
    const query = (username || email || '').trim().toLowerCase();
    if (providedCode && query) {
      const user = await User.findOne({ $or: [{ username: query }, { email: query }] });
      if (user) {
        const cfReset = await getPasswordResetFromCloudflare(user.username);
        const cfValid =
          cfReset &&
          new Date(cfReset.expiresAt) > new Date() &&
          (cfReset.otp === providedCode || cfReset.token === providedCode);
        const dbValid =
          user.resetPasswordToken === providedCode &&
          (!user.resetPasswordExpires || new Date(user.resetPasswordExpires) > new Date());

        if (cfValid || dbValid) {
          return res.status(200).json({ email: user.email, username: user.username, verified: true });
        }
      }
    }

    return res.status(400).json({ message: 'Invalid or expired reset code', error: 'Invalid or expired reset code' });
  } catch (_err) {
    return res.status(500).json({ message: 'Internal server error', error: 'Internal server error' });
  }
}

// 11. Confirm Reset Password (Firebase or Cloudflare R2)
export async function confirmResetPassword(req, res) {
  try {
    const { oobCode, code, token, newPassword, username, email } = req.body;
    if (!newPassword) {
      return res.status(400).json({ message: 'New password is required', error: 'New password is required' });
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      return res.status(400).json({ message: passwordError, error: passwordError });
    }

    let resolvedEmail = null;
    let verified = false;

    if (oobCode) {
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=${FIREBASE_API_KEY}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oobCode, newPassword })
      });
      if (response.ok) {
        const data = await response.json();
        resolvedEmail = data.email;
        verified = true;
      } else {
        const errData = await response.json().catch(() => ({}));
        return res.status(400).json({
          message: errData.error?.message || 'Invalid or expired reset code',
          error: errData.error?.message || 'Invalid or expired reset code'
        });
      }
    }

    const providedCode = (code || token || '').trim();
    const query = (resolvedEmail || email || username || '').toLowerCase().trim();
    if (!query) {
      return res.status(400).json({ message: 'Account identifier is required', error: 'Account identifier is required' });
    }

    const user = await User.findOne({ $or: [{ email: query }, { username: query }] });
    if (!user) {
      return res.status(404).json({ message: 'User account not found', error: 'User account not found' });
    }

    if (!verified) {
      if (!providedCode) {
        return res.status(400).json({ message: 'Reset code is required', error: 'Reset code is required' });
      }
      const cfReset = await getPasswordResetFromCloudflare(user.username);
      const cfValid =
        cfReset &&
        new Date(cfReset.expiresAt) > new Date() &&
        (cfReset.otp === providedCode || cfReset.token === providedCode);
      const dbValid =
        user.resetPasswordToken === providedCode &&
        (!user.resetPasswordExpires || new Date(user.resetPasswordExpires) > new Date());

      if (!cfValid && !dbValid) {
        return res.status(400).json({
          message: 'Invalid or expired verification code',
          error: 'Invalid or expired verification code'
        });
      }
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.password = newPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    await deletePasswordResetFromCloudflare(user.username);

    return res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (_err) {
    return res.status(500).json({ message: 'Internal server error', error: 'Internal server error' });
  }
}

// 12. Card Visibility Settings (Student_Libary specification)
export async function getCardVisibility(key) {
  const setting = await SystemSetting.findOne({ key });
  return setting ? setting.value : true;
}

export async function setCardVisibility(key, visible) {
  await SystemSetting.findOneAndUpdate(
    { key },
    { value: !!visible },
    { upsert: true, new: true }
  );
}

export async function getAdminCardVisibility(_req, res) {
  const visible = await getCardVisibility('show_admin_card');
  res.json({ visible });
}

export async function setAdminCardVisibility(req, res) {
  const { visible } = req.body;
  await setCardVisibility('show_admin_card', visible);
  res.json({ success: true, visible: !!visible });
}

export async function getStudentCardVisibility(_req, res) {
  const visible = await getCardVisibility('show_student_card');
  res.json({ visible });
}

export async function setStudentCardVisibility(req, res) {
  const { visible } = req.body;
  await setCardVisibility('show_student_card', visible);
  res.json({ success: true, visible: !!visible });
}
