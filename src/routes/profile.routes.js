const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { getDb } = require('../config/db');

const router = express.Router();

const uploadDir = process.env.UPLOAD_DIR || (process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, '..', '..', 'public', 'uploads'));
try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
} catch (e) {
  console.warn('Could not create uploadDir:', e.message);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase();
    cb(null, `avatar-${req.user?.id || 'user'}-${Date.now()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  try {
    const token = authHeader.split(' ')[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'kalpra_tech_super_secret_key_2026');
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// GET /api/profile (Get current user's profile + quick activity counts)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const user = await db.get(
      'SELECT id, name, email, role, designation, avatar_url, bio, accent_color, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const leadStats = await db.get('SELECT COUNT(*) as total FROM leads WHERE assigned_to_id = ?', [req.user.id]);
    const dealStats = await db.get(
      "SELECT COUNT(*) as won, COALESCE(SUM(amount), 0) as revenue FROM deals WHERE owner_id = ? AND stage = 'WON'",
      [req.user.id]
    );
    const taskStats = await db.get(
      "SELECT COUNT(*) as completed FROM tasks WHERE assigned_to_id = ? AND status = 'COMPLETED'",
      [req.user.id]
    );

    res.json({
      user,
      stats: {
        leadsCount: leadStats.total || 0,
        dealsWon: dealStats.won || 0,
        revenue: dealStats.revenue || 0,
        tasksCompleted: taskStats.completed || 0,
      },
    });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ message: 'Failed to load profile.' });
  }
});

// PATCH /api/profile (Update name, designation, bio, accent_color)
router.patch('/', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const current = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!current) return res.status(404).json({ message: 'User not found.' });

    const name = (req.body.name || current.name).trim();
    const designation = (req.body.designation !== undefined ? req.body.designation : current.designation).trim();
    const bio = (req.body.bio !== undefined ? req.body.bio : current.bio).trim();
    const accent_color = req.body.accent_color || current.accent_color || '#be185d';

    await db.run(
      'UPDATE users SET name = ?, designation = ?, bio = ?, accent_color = ? WHERE id = ?',
      [name, designation, bio, accent_color, req.user.id]
    );

    const updated = await db.get(
      'SELECT id, name, email, role, designation, avatar_url, bio, accent_color FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ user: updated });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ message: 'Failed to update profile.' });
  }
});

// POST /api/profile/avatar (Upload profile photo)
router.post('/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file.' });
    }
    const avatarUrl = `/uploads/${req.file.filename}`;
    const db = await getDb();
    await db.run('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, req.user.id]);

    res.json({ avatar_url: avatarUrl });
  } catch (err) {
    console.error('Avatar upload error:', err);
    res.status(500).json({ message: 'Failed to upload profile photo.' });
  }
});

// POST /api/profile/change-password (Reset password securely)
router.post('/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Both current and new passwords are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const db = await getDb();
    const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ message: 'Failed to change password.' });
  }
});

module.exports = router;