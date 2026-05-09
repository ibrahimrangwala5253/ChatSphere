// ─────────────────────────────────────────
// middleware/auth.js — JWT verification
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
const jwt = require('jsonwebtoken');
const { dbHelpers } = require('../config/db');

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = dbHelpers.get('SELECT * FROM users WHERE id = ?', [decoded.userId]);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });

    // Attach user to request (without password)
    const { password: _, ...safeUser } = user;
    req.user = safeUser;
    next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    return res.status(401).json({ success: false, message: msg });
  }
};

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return next();
  authMiddleware(req, res, next);
};

module.exports = { authMiddleware, optionalAuth };
