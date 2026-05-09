// ─────────────────────────────────────────
// database/db.js — SQLite connection
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'database', 'chatsphere.db');

// Ensure directory exists
const dir = path.dirname(DB_PATH);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH, {
      verbose: process.env.NODE_ENV === 'development' ? console.log : null,
    });
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('synchronous = NORMAL');
    initSchema();
  }
  return db;
}

function initSchema() {
  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  if (!fs.existsSync(schemaPath)) {
    console.warn('⚠️  schema.sql not found, skipping init');
    return;
  }
  const sql = fs.readFileSync(schemaPath, 'utf8');
  // Execute each statement (split by ; but skip empty lines & comments)
  const stmts = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));
  db.transaction(() => {
    for (const stmt of stmts) {
      try { db.prepare(stmt).run(); } catch {}
    }
  })();
  console.log('✅ Database schema initialized');
}

// ─────────────────────────────────────────
// Helper wrappers
// ─────────────────────────────────────────
const dbHelpers = {
  get: (sql, params = []) => getDb().prepare(sql).get(...params),
  all: (sql, params = []) => getDb().prepare(sql).all(...params),
  run: (sql, params = []) => getDb().prepare(sql).run(...params),
  tx:  (fn) => getDb().transaction(fn)(),
};

module.exports = { getDb, dbHelpers };
