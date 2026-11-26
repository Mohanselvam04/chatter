import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { SystemSetting } from '../models/SystemSetting.js';
import {
  savePasswordResetToCloudflare,
  getPasswordResetFromCloudflare,
  deletePasswordResetFromCloudflare
} from '../services/cloudflareService.js';
import { sendPasswordResetEmail } from '../config/mailer.js';
import { validatePassword } from '../utils/validators.js';

const JWT_SECRET = process.env.JWT_SECRET || 'chatter_super_secret_jwt_key_2026';
const FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyBfxXLZ27h-bTm_KbBJV6lD7MpIYkMWRf4';

// 1. Register User in MongoDB Chatter collection (User_details)
export async function register(req, res) {
  try {
    const { username, email, displayName, name, password, avatarColor, bio } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Password validation: 6+ combined chars, 1 uppercase, 1 lowercase, 1 special character
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email ? email.trim().toLowerCase() : `${cleanUsername}@chatter.local`;

    const existingUser = await User.findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }]
    });

    if (existingUser) {
      return res.status(409).json({ error: 'Username or email already exists in MongoDB.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userDisplayName = displayName?.trim() || name?.trim() || cleanUsername;

    const user = await User.create({
      username: cleanUsername,
      email: cleanEmail,
      name: userDisplayName,
      displayName: userDisplayName,
      passwordHash,
      role: 'user',
      avatarColor: avatarColor || '#00E5FF',
      bio: bio || 'Hey there! I am using Chatter.',
      status: 'online'
    });

    console.log(`[Chatter Auth] ✅ New user stored in MongoDB User_details: ${user.username} (${user.email})`);

    const token = jwt.sign({ id: user._id, username: user.username, email: user.email }, JWT_SECRET, {
      expiresIn: '30d'
    });

    res.status(201).json({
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
    console.error('[Chatter Auth] Registration error:', err);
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
      return res.status(401).json({ error: 'Invalid username or password' });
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
      return res.status(400).json({ error: 'Please enter your username or registered email' });
    }

    const user = await User.findOne({
      $or: [{ username: identifier }, { email: identifier }]
    });

    if (!user) {
      return res.status(404).json({ error: 'No account found with that username or email' });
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

    // 3. Send REAL email to user's registered email address
    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      username: user.displayName || user.username,
      resetCode: otp
    });

    if (!emailResult.success) {
      await deletePasswordResetFromCloudflare(user.username);
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      return res.status(502).json({ error: 'Unable to dispatch the password recovery email. Please try again later.' });
    }

    res.json({
      success: true,
      message: `Password reset email dispatched to ${user.email}. Please check your inbox.`,
      email: user.email,
      username: user.username,
      resetCode: otp,
      emailPreviewUrl: emailResult.previewUrl || null,
      storage: 'Cloudflare R2 (student-lib/chatter)'
    });
  } catch (err) {
    console.error('[Chatter Auth] Forgot password error:', err);
    res.status(500).json({ error: err.message });
  }
}

// 4. Reset Password with Code -> Verified via Cloudflare R2 & Updates MongoDB
export async function resetPassword(req, res) {
  try {
    const { username, code, newPassword } = req.body;

    if (!username || !code || !newPassword) {
      return res.status(400).json({ error: 'Username, 6-digit code, and new password are required' });
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const cleanUsername = username.trim().toLowerCase();
    const user = await User.findOne({ username: cleanUsername });

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    // 1. Verify against Cloudflare R2
    let verified = false;
    const cfReset = await getPasswordResetFromCloudflare(cleanUsername);

    if (cfReset) {
      const isExpired = new Date(cfReset.expiresAt) < new Date();
      if (!isExpired && (cfReset.otp === code.trim() || cfReset.token === code.trim())) {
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
    await deletePasswordResetFromCloudflare(cleanUsername);

    console.log(`[Chatter Auth] 🔑 Password updated in MongoDB for user: ${cleanUsername}`);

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
    const { oobCode, username } = req.body;
    if (oobCode) {
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=${FIREBASE_API_KEY}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oobCode })
      });
      if (response.ok) {
        const data = await response.json();
        return res.status(200).json({ email: data.email, requestType: data.requestType });
      }
    }

    if (username) {
      const cfReset = await getPasswordResetFromCloudflare(username);
      if (cfReset && new Date(cfReset.expiresAt) > new Date()) {
        return res.status(200).json({ email: cfReset.email, verified: true });
      }
    }

    return res.status(400).json({ message: 'Invalid or expired reset code' });
  } catch (err) {
    return res.status(500).json({ message: 'Internal server error' });
  }
}

// 11. Confirm Reset Password (Firebase / Direct)
export async function confirmResetPassword(req, res) {
  try {
    const { oobCode, newPassword, username } = req.body;
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    let email = null;
    if (oobCode) {
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=${FIREBASE_API_KEY}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oobCode, newPassword })
      });
      if (response.ok) {
        const data = await response.json();
        email = data.email;
      }
    }

    const query = email ? { email: email.toLowerCase().trim() } : { username: username?.toLowerCase().trim() };
    const user = await User.findOne(query);
    if (user) {
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      user.password = newPassword;
      await user.save();
      return res.status(200).json({ success: true, message: 'Password updated successfully' });
    }

    return res.status(400).json({ message: 'Unable to update password for account' });
  } catch (err) {
    return res.status(500).json({ message: 'Internal server error' });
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
