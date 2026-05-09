// ─────────────────────────────────────────
// routes/auth.js — Authentication
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { dbHelpers } = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
  const refreshToken = jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
  return { accessToken, refreshToken };
};

const saveRefreshToken = (userId, token) => {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  dbHelpers.run(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
    [userId, token, expiresAt]
  );
};

// ── POST /api/auth/register ──────────────
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password, name, phone = '' } = req.body;

    const existing = dbHelpers.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const hashedPw = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS) || 10);
    const userId = uuidv4();

    dbHelpers.tx(() => {
      dbHelpers.run(
        `INSERT INTO users (id, email, password, name, phone) VALUES (?, ?, ?, ?, ?)`,
        [userId, email, hashedPw, name, phone]
      );
      dbHelpers.run('INSERT INTO user_settings (user_id) VALUES (?)', [userId]);
    });

    const { accessToken, refreshToken } = generateTokens(userId);
    saveRefreshToken(userId, refreshToken);

    const user = dbHelpers.get('SELECT id, email, name, bio, phone, status, avatar_url, is_online, created_at FROM users WHERE id = ?', [userId]);

    res.status(201).json({ success: true, user, accessToken, refreshToken });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Registration failed' });
  }
});

// ── POST /api/auth/login ─────────────────
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;
    const user = dbHelpers.get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Mark online
    dbHelpers.run(
      'UPDATE users SET is_online = 1, last_seen = CURRENT_TIMESTAMP WHERE id = ?',
      [user.id]
    );

    const { accessToken, refreshToken } = generateTokens(user.id);
    saveRefreshToken(user.id, refreshToken);

    const { password: _, ...safeUser } = user;
    safeUser.is_online = 1;

    res.json({ success: true, user: safeUser, accessToken, refreshToken });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Login failed' });
  }
});

// ── POST /api/auth/refresh ───────────────
router.post('/refresh', (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(401).json({ success: false, message: 'Refresh token required' });
  }
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const stored = dbHelpers.get(
      'SELECT * FROM refresh_tokens WHERE token = ? AND user_id = ?',
      [refreshToken, decoded.userId]
    );
    if (!stored) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }
    if (new Date(stored.expires_at) < new Date()) {
      dbHelpers.run('DELETE FROM refresh_tokens WHERE token = ?', [refreshToken]);
      return res.status(401).json({ success: false, message: 'Refresh token expired' });
    }

    // Rotate token
    dbHelpers.run('DELETE FROM refresh_tokens WHERE token = ?', [refreshToken]);
    const tokens = generateTokens(decoded.userId);
    saveRefreshToken(decoded.userId, tokens.refreshToken);

    res.json({ success: true, ...tokens });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
});

// ── POST /api/auth/logout ────────────────
router.post('/logout', authMiddleware, (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      dbHelpers.run('DELETE FROM refresh_tokens WHERE token = ?', [refreshToken]);
    }
    dbHelpers.run(
      'UPDATE users SET is_online = 0, last_seen = CURRENT_TIMESTAMP WHERE id = ?',
      [req.user.id]
    );
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Logout failed' });
  }
});

// ── GET /api/auth/me ─────────────────────
router.get('/me', authMiddleware, (req, res) => {
  const settings = dbHelpers.get('SELECT * FROM user_settings WHERE user_id = ?', [req.user.id]);
  res.json({ success: true, user: req.user, settings });
});

module.exports = router;
