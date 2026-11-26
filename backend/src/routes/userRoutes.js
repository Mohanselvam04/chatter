import { Router } from 'express';
import { User } from '../models/User.js';
import { authenticateJwt } from '../middleware/auth.js';

const router = Router();

router.get('/profile', authenticateJwt, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password -passwordHash');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/profile', authenticateJwt, async (req, res) => {
  try {
    const { name, displayName, bio, avatar, avatarColor } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        ...(name ? { name, displayName: name } : {}),
        ...(displayName ? { displayName } : {}),
        ...(bio ? { bio } : {}),
        ...(avatar ? { avatar, avatarUrl: avatar } : {}),
        ...(avatarColor ? { avatarColor } : {})
      },
      { new: true }
    ).select('-password -passwordHash');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Fetch user details by username, email, or id
router.get('/find/:query', async (req, res) => {
  try {
    const rawQuery = (req.params.query || '').trim();
    if (!rawQuery) {
      return res.status(400).json({ error: 'Query parameter is required' });
    }
    const cleanQuery = rawQuery.toLowerCase();
    const user = await User.findOne({
      $or: [
        { username: cleanQuery },
        { email: cleanQuery },
        ...(rawQuery.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: rawQuery }] : [])
      ]
    }).select('-password -passwordHash -resetPasswordToken -resetPasswordExpires');

    if (!user) {
      return res.status(404).json({ error: 'User not found with provided username or email' });
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch user details by username specifically
router.get('/by-username/:username', async (req, res) => {
  try {
    const username = (req.params.username || '').trim().toLowerCase();
    const user = await User.findOne({ username }).select('-password -passwordHash -resetPasswordToken -resetPasswordExpires');
    if (!user) return res.status(404).json({ error: 'User not found with username: ' + username });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch user details by email specifically
router.get('/by-email/:email', async (req, res) => {
  try {
    const email = (req.params.email || '').trim().toLowerCase();
    const user = await User.findOne({ email }).select('-password -passwordHash -resetPasswordToken -resetPasswordExpires');
    if (!user) return res.status(404).json({ error: 'User not found with email: ' + email });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
