// ─────────────────────────────────────────
// routes/users.js — User profile & settings
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { dbHelpers } = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

// All routes require auth
router.use(authMiddleware);

// ── GET /api/users/search?q= ─────────────
router.get('/search', (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ success: true, users: [] });
  }
  const users = dbHelpers.all(
    `SELECT id, name, email, bio, avatar_url, status, is_online, last_seen
     FROM users
     WHERE id != ? AND (
       LOWER(name) LIKE ? OR LOWER(email) LIKE ?
     ) LIMIT 20`,
    [req.user.id, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`]
  );
  res.json({ success: true, users });
});

// ── GET /api/users/:id ───────────────────
router.get('/:id', (req, res) => {
  const user = dbHelpers.get(
    `SELECT id, name, email, bio, phone, avatar_url, status, is_online, last_seen, created_at
     FROM users WHERE id = ?`,
    [req.params.id]
  );
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.json({ success: true, user });
});

// ── PATCH /api/users/me ──────────────────
router.patch('/me', [
  body('name').optional().trim().isLength({ min: 2 }),
  body('bio').optional().trim().isLength({ max: 200 }),
  body('phone').optional().trim(),
  body('status').optional().isIn(['available','busy','away','invisible']),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const fields = ['name', 'bio', 'phone', 'status', 'theme', 'avatar_url'];
  const updates = {};
  fields.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: 'No fields to update' });
  }

  const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  const values = [...Object.values(updates), req.user.id];

  dbHelpers.run(
    `UPDATE users SET ${setClauses}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    values
  );

  const updated = dbHelpers.get(
    `SELECT id, name, email, bio, phone, avatar_url, status, theme, is_online, last_seen
     FROM users WHERE id = ?`,
    [req.user.id]
  );

  res.json({ success: true, user: updated });
});

// ── PATCH /api/users/me/settings ─────────
router.patch('/me/settings', (req, res) => {
  const allowed = [
    'notifs','sound','preview','vibrate','in_app_notifs','group_notifs',
    'read_receipts','online_visibility','last_seen_visibility','photo_visibility',
    'two_fa','enter_to_send','auto_download','link_previews',
    'font_size','bubble_style',
  ];

  const updates = {};
  allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: 'No settings to update' });
  }

  // Upsert settings
  const existing = dbHelpers.get('SELECT user_id FROM user_settings WHERE user_id = ?', [req.user.id]);
  if (!existing) {
    dbHelpers.run('INSERT INTO user_settings (user_id) VALUES (?)', [req.user.id]);
  }

  const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  dbHelpers.run(
    `UPDATE user_settings SET ${setClauses}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
    [...Object.values(updates), req.user.id]
  );

  const settings = dbHelpers.get('SELECT * FROM user_settings WHERE user_id = ?', [req.user.id]);
  res.json({ success: true, settings });
});

// ── PATCH /api/users/me/password ─────────
const bcrypt = require('bcryptjs');

router.patch('/me/password', [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const user = dbHelpers.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  const valid = await bcrypt.compare(req.body.currentPassword, user.password);
  if (!valid) {
    return res.status(401).json({ success: false, message: 'Current password is incorrect' });
  }

  const hashed = await bcrypt.hash(req.body.newPassword, parseInt(process.env.BCRYPT_ROUNDS) || 10);
  dbHelpers.run('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [hashed, req.user.id]);

  res.json({ success: true, message: 'Password changed successfully' });
});

module.exports = router;
