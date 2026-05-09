// ─────────────────────────────────────────
// routes/messages.js — Conversations & DMs
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { dbHelpers } = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// ── Helper: get/create DM conversation ───
function getOrCreateDM(userId1, userId2) {
  // Find existing DM between these two users
  const existing = dbHelpers.get(
    `SELECT c.id FROM conversations c
     JOIN conversation_members m1 ON m1.conversation_id = c.id AND m1.user_id = ?
     JOIN conversation_members m2 ON m2.conversation_id = c.id AND m2.user_id = ?
     GROUP BY c.id
     HAVING COUNT(DISTINCT m1.user_id || m2.user_id) >= 1
     LIMIT 1`,
    [userId1, userId2]
  );
  if (existing) return existing.id;

  const convId = uuidv4();
  dbHelpers.tx(() => {
    dbHelpers.run('INSERT INTO conversations (id) VALUES (?)', [convId]);
    dbHelpers.run(
      'INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)',
      [convId, userId1]
    );
    dbHelpers.run(
      'INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)',
      [convId, userId2]
    );
  });
  return convId;
}

// ── GET /api/conversations ───────────────
router.get('/conversations', (req, res) => {
  const convs = dbHelpers.all(
    `SELECT
       c.id,
       c.updated_at,
       m_last.content as last_message,
       m_last.created_at as last_message_at,
       m_last.sender_id as last_sender_id,
       u.id as other_user_id,
       u.name as other_user_name,
       u.avatar_url as other_user_avatar,
       u.is_online as other_user_online,
       u.status as other_user_status,
       (SELECT COUNT(*) FROM messages mx
        JOIN conversation_members cm ON cm.conversation_id = mx.conversation_id
        WHERE mx.conversation_id = c.id
          AND mx.sender_id != ? AND mx.is_deleted = 0
          AND mx.created_at > cm.last_read_at
          AND cm.user_id = ?) as unread_count
     FROM conversations c
     JOIN conversation_members me ON me.conversation_id = c.id AND me.user_id = ?
     JOIN conversation_members other ON other.conversation_id = c.id AND other.user_id != ?
     JOIN users u ON u.id = other.user_id
     LEFT JOIN messages m_last ON m_last.id = (
       SELECT id FROM messages
       WHERE conversation_id = c.id AND is_deleted = 0
       ORDER BY created_at DESC LIMIT 1
     )
     ORDER BY COALESCE(m_last.created_at, c.updated_at) DESC`,
    [req.user.id, req.user.id, req.user.id, req.user.id]
  );
  res.json({ success: true, conversations: convs });
});

// ── GET /api/conversations/with/:userId ──
router.get('/conversations/with/:userId', (req, res) => {
  const convId = getOrCreateDM(req.user.id, req.params.userId);
  const other = dbHelpers.get(
    'SELECT id, name, email, bio, avatar_url, status, is_online, last_seen FROM users WHERE id = ?',
    [req.params.userId]
  );
  res.json({ success: true, conversationId: convId, otherUser: other });
});

// ── GET /api/messages/:conversationId ────
router.get('/:conversationId', (req, res) => {
  // Verify membership
  const member = dbHelpers.get(
    'SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
    [req.params.conversationId, req.user.id]
  );
  if (!member) {
    return res.status(403).json({ success: false, message: 'Not a member of this conversation' });
  }

  const limit = parseInt(req.query.limit) || 50;
  const before = req.query.before; // cursor-based pagination

  let sql = `
    SELECT m.id, m.content, m.type, m.status, m.sender_id, m.reply_to,
           m.created_at, m.updated_at, m.is_deleted,
           u.name as sender_name, u.avatar_url as sender_avatar
    FROM messages m
    JOIN users u ON u.id = m.sender_id
    WHERE m.conversation_id = ? AND m.is_deleted = 0
  `;
  const params = [req.params.conversationId];

  if (before) {
    sql += ' AND m.created_at < ?';
    params.push(before);
  }

  sql += ' ORDER BY m.created_at DESC LIMIT ?';
  params.push(limit);

  const messages = dbHelpers.all(sql, params).reverse();

  // Update last_read
  dbHelpers.run(
    'UPDATE conversation_members SET last_read_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND user_id = ?',
    [req.params.conversationId, req.user.id]
  );

  res.json({ success: true, messages });
});

// ── POST /api/messages ───────────────────
router.post('/', [
  body('conversationId').notEmpty(),
  body('content').trim().isLength({ min: 1, max: 4000 }),
  body('type').optional().isIn(['text','image','file']),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { conversationId, content, type = 'text', replyTo } = req.body;

  const member = dbHelpers.get(
    'SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
    [conversationId, req.user.id]
  );
  if (!member) {
    return res.status(403).json({ success: false, message: 'Not a member' });
  }

  const msgId = uuidv4();
  dbHelpers.tx(() => {
    dbHelpers.run(
      'INSERT INTO messages (id, conversation_id, sender_id, content, type, reply_to) VALUES (?, ?, ?, ?, ?, ?)',
      [msgId, conversationId, req.user.id, content, type, replyTo || null]
    );
    dbHelpers.run(
      'UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [conversationId]
    );
  });

  const msg = dbHelpers.get(
    `SELECT m.*, u.name as sender_name, u.avatar_url as sender_avatar
     FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?`,
    [msgId]
  );

  // Emit via Socket.io (attached to req by server.js)
  if (req.io) req.io.to(conversationId).emit('new_message', msg);

  res.status(201).json({ success: true, message: msg });
});

// ── DELETE /api/messages/:id ─────────────
router.delete('/:id', (req, res) => {
  const msg = dbHelpers.get('SELECT * FROM messages WHERE id = ?', [req.params.id]);
  if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
  if (msg.sender_id !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Can only delete your own messages' });
  }

  dbHelpers.run('UPDATE messages SET is_deleted = 1, content = "[Message deleted]" WHERE id = ?', [req.params.id]);
  if (req.io) req.io.to(msg.conversation_id).emit('message_deleted', { messageId: req.params.id });

  res.json({ success: true, message: 'Message deleted' });
});

// ── PATCH /api/messages/:id/read ─────────
router.patch('/:id/read', (req, res) => {
  const msg = dbHelpers.get('SELECT * FROM messages WHERE id = ?', [req.params.id]);
  if (!msg) return res.status(404).json({ success: false, message: 'Not found' });

  dbHelpers.run(
    'INSERT OR IGNORE INTO message_reads (message_id, user_id) VALUES (?, ?)',
    [req.params.id, req.user.id]
  );
  dbHelpers.run(
    'UPDATE messages SET status = "read" WHERE id = ? AND sender_id != ?',
    [req.params.id, req.user.id]
  );

  if (req.io) req.io.to(msg.conversation_id).emit('message_read', { messageId: req.params.id, userId: req.user.id });
  res.json({ success: true });
});

module.exports = router;
