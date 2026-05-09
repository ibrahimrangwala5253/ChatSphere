-- ============================================================
-- ChatSphere Database Schema
-- Made by Ibrahim
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- ─────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id           TEXT PRIMARY KEY,
  email        TEXT UNIQUE NOT NULL,
  password     TEXT NOT NULL,
  name         TEXT NOT NULL,
  bio          TEXT DEFAULT 'Hey there! I am using ChatSphere 👋',
  phone        TEXT DEFAULT '',
  avatar_url   TEXT DEFAULT '',
  status       TEXT DEFAULT 'available' CHECK(status IN ('available','busy','away','invisible')),
  theme        TEXT DEFAULT 'dark',
  is_online    INTEGER DEFAULT 0,
  last_seen    DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- CONTACTS (Friend relationships)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contacts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname     TEXT DEFAULT '',
  is_blocked   INTEGER DEFAULT 0,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, contact_id)
);

-- ─────────────────────────────────────────
-- CONVERSATIONS (Direct Message threads)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id           TEXT PRIMARY KEY,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- CONVERSATION MEMBERS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_read_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_muted        INTEGER DEFAULT 0,
  PRIMARY KEY (conversation_id, user_id)
);

-- ─────────────────────────────────────────
-- MESSAGES
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content         TEXT NOT NULL,
  type            TEXT DEFAULT 'text' CHECK(type IN ('text','image','file','system')),
  status          TEXT DEFAULT 'sent' CHECK(status IN ('sent','delivered','read')),
  reply_to        TEXT REFERENCES messages(id),
  is_deleted      INTEGER DEFAULT 0,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- MESSAGE READS (per-user read tracking)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS message_reads (
  message_id  TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (message_id, user_id)
);

-- ─────────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT DEFAULT '',
  data        TEXT DEFAULT '{}',
  is_read     INTEGER DEFAULT 0,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- USER SETTINGS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
  user_id              TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  notifs               INTEGER DEFAULT 1,
  sound                INTEGER DEFAULT 1,
  preview              INTEGER DEFAULT 1,
  vibrate              INTEGER DEFAULT 0,
  in_app_notifs        INTEGER DEFAULT 1,
  group_notifs         INTEGER DEFAULT 1,
  read_receipts        INTEGER DEFAULT 1,
  online_visibility    TEXT DEFAULT 'Everyone',
  last_seen_visibility TEXT DEFAULT 'Everyone',
  photo_visibility     TEXT DEFAULT 'Everyone',
  two_fa               INTEGER DEFAULT 0,
  enter_to_send        INTEGER DEFAULT 1,
  auto_download        INTEGER DEFAULT 1,
  link_previews        INTEGER DEFAULT 1,
  font_size            TEXT DEFAULT 'medium',
  bubble_style         TEXT DEFAULT 'rounded',
  updated_at           DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- REFRESH TOKENS (JWT rotation)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT UNIQUE NOT NULL,
  expires_at  DATETIME NOT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_messages_conv    ON messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_sender  ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_conv_members     ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_user    ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_notifs_user      ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens   ON refresh_tokens(user_id, token);

-- ─────────────────────────────────────────
-- SEED DATA (Demo users)
-- ─────────────────────────────────────────
-- Passwords are bcrypt hash of 'demo123'
INSERT OR IGNORE INTO users (id, email, password, name, bio, phone, status) VALUES
  ('ibrahim01', 'ibrahim@chatsphere.app',
   '$2b$10$YourHashHere_ReplaceWithRealBcrypt1',
   'Ibrahim', 'ChatSphere Creator & Developer 🚀', '+1 (555) 000-0001', 'available'),
  ('demo_sarah','sarah@demo.app',
   '$2b$10$YourHashHere_ReplaceWithRealBcrypt2',
   'Sarah Johnson','Senior Product Designer @ Meta','+1 (555) 100-0001','available'),
  ('demo_ahmed','ahmed@demo.app',
   '$2b$10$YourHashHere_ReplaceWithRealBcrypt3',
   'Ahmed Khan','Software Engineer @ Google','+1 (555) 100-0002','away'),
  ('demo_lisa','lisa@demo.app',
   '$2b$10$YourHashHere_ReplaceWithRealBcrypt4',
   'Lisa Chen','Product Manager · Tech Corp','+1 (555) 100-0003','available'),
  ('demo_marcus','marcus@demo.app',
   '$2b$10$YourHashHere_ReplaceWithRealBcrypt5',
   'Marcus Williams','Full Stack Developer','+1 (555) 100-0004','busy');

INSERT OR IGNORE INTO user_settings (user_id) SELECT id FROM users;
