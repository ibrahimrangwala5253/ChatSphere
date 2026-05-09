// ─────────────────────────────────────────
// server.js — ChatSphere Main Server
// Made by Ibrahim
// ─────────────────────────────────────────
require('dotenv').config();

const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');
const jwt        = require('jsonwebtoken');
const path       = require('path');

const { getDb, dbHelpers } = require('./config/db');
const authRoutes     = require('./routes/auth');
const usersRoutes    = require('./routes/users');
const contactsRoutes = require('./routes/contacts');
const messagesRoutes = require('./routes/messages');

const app    = express();
const server = http.createServer(app);

// ── Socket.io ────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Attach io to every request
app.use((req, _, next) => { req.io = io; next(); });

// ── Middleware ────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiter
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Auth routes get stricter limits
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.use('/api/auth/', authLimiter);

// ── Initialize DB ─────────────────────────
getDb();

// ── Routes ────────────────────────────────
app.use('/api/auth',         authRoutes);
app.use('/api/users',        usersRoutes);
app.use('/api/contacts',     contactsRoutes);
app.use('/api/messages',     messagesRoutes);
app.use('/api/conversations', messagesRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '💬 ChatSphere API is running',
    made_by: 'Ibrahim',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
  });
});

// 404
app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('💥 Server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// ── Socket.io Real-time ───────────────────
const onlineUsers = new Map(); // userId -> socketId

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication required'));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.userId;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.userId;
  onlineUsers.set(userId, socket.id);

  // Mark user online
  dbHelpers.run('UPDATE users SET is_online = 1 WHERE id = ?', [userId]);
  socket.broadcast.emit('user_online', { userId });

  console.log(`✅ Socket connected: ${userId}`);

  // Join conversation rooms
  socket.on('join_conversation', (conversationId) => {
    socket.join(conversationId);
  });

  socket.on('leave_conversation', (conversationId) => {
    socket.leave(conversationId);
  });

  // Typing indicators
  socket.on('typing_start', ({ conversationId }) => {
    socket.to(conversationId).emit('typing_start', { userId, conversationId });
  });

  socket.on('typing_stop', ({ conversationId }) => {
    socket.to(conversationId).emit('typing_stop', { userId, conversationId });
  });

  // Message delivered
  socket.on('message_delivered', ({ messageId }) => {
    try {
      dbHelpers.run(
        'UPDATE messages SET status = "delivered" WHERE id = ? AND status = "sent"',
        [messageId]
      );
      const msg = dbHelpers.get('SELECT * FROM messages WHERE id = ?', [messageId]);
      if (msg) {
        const senderSocketId = onlineUsers.get(msg.sender_id);
        if (senderSocketId) {
          io.to(senderSocketId).emit('message_status_update', {
            messageId,
            status: 'delivered',
          });
        }
      }
    } catch {}
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(userId);
    dbHelpers.run(
      'UPDATE users SET is_online = 0, last_seen = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    );
    socket.broadcast.emit('user_offline', { userId });
    console.log(`❌ Socket disconnected: ${userId}`);
  });
});

// ── Start Server ──────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════╗
║   💬  ChatSphere API Server v2.0.0    ║
║   Made by Ibrahim                     ║
╠═══════════════════════════════════════╣
║   🚀 Running on  http://localhost:${PORT} ║
║   📦 Environment  ${(process.env.NODE_ENV || 'development').padEnd(14)}  ║
║   🗄️  Database    SQLite              ║
╚═══════════════════════════════════════╝
  `);
});

module.exports = { app, server };
