// ─────────────────────────────────────────
// routes/contacts.js — Contacts management
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
const express = require('express');
const router = express.Router();
const { dbHelpers } = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// ── GET /api/contacts ────────────────────
router.get('/', (req, res) => {
  const contacts = dbHelpers.all(
    `SELECT u.id, u.name, u.email, u.bio, u.avatar_url, u.status,
            u.is_online, u.last_seen, c.nickname, c.is_blocked, c.created_at as added_at
     FROM contacts c
     JOIN users u ON u.id = c.contact_id
     WHERE c.user_id = ? AND c.is_blocked = 0
     ORDER BY u.name ASC`,
    [req.user.id]
  );
  res.json({ success: true, contacts });
});

// ── POST /api/contacts ───────────────────
router.post('/', (req, res) => {
  const { contactId, nickname = '' } = req.body;
  if (!contactId) {
    return res.status(400).json({ success: false, message: 'contactId is required' });
  }
  if (contactId === req.user.id) {
    return res.status(400).json({ success: false, message: 'Cannot add yourself' });
  }

  const target = dbHelpers.get('SELECT id FROM users WHERE id = ?', [contactId]);
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });

  const exists = dbHelpers.get(
    'SELECT id FROM contacts WHERE user_id = ? AND contact_id = ?',
    [req.user.id, contactId]
  );
  if (exists) {
    return res.status(409).json({ success: false, message: 'Contact already added' });
  }

  dbHelpers.run(
    'INSERT INTO contacts (user_id, contact_id, nickname) VALUES (?, ?, ?)',
    [req.user.id, contactId, nickname]
  );

  res.status(201).json({ success: true, message: 'Contact added' });
});

// ── DELETE /api/contacts/:id ─────────────
router.delete('/:id', (req, res) => {
  dbHelpers.run(
    'DELETE FROM contacts WHERE user_id = ? AND contact_id = ?',
    [req.user.id, req.params.id]
  );
  res.json({ success: true, message: 'Contact removed' });
});

// ── POST /api/contacts/:id/block ─────────
router.post('/:id/block', (req, res) => {
  const exists = dbHelpers.get(
    'SELECT id FROM contacts WHERE user_id = ? AND contact_id = ?',
    [req.user.id, req.params.id]
  );
  if (exists) {
    dbHelpers.run(
      'UPDATE contacts SET is_blocked = 1 WHERE user_id = ? AND contact_id = ?',
      [req.user.id, req.params.id]
    );
  } else {
    dbHelpers.run(
      'INSERT INTO contacts (user_id, contact_id, is_blocked) VALUES (?, ?, 1)',
      [req.user.id, req.params.id]
    );
  }
  res.json({ success: true, message: 'User blocked' });
});

// ── POST /api/contacts/:id/unblock ───────
router.post('/:id/unblock', (req, res) => {
  dbHelpers.run(
    'UPDATE contacts SET is_blocked = 0 WHERE user_id = ? AND contact_id = ?',
    [req.user.id, req.params.id]
  );
  res.json({ success: true, message: 'User unblocked' });
});

module.exports = router;
