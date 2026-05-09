# 💬 ChatSphere — Full-Stack Messenger App
### Made by Ibrahim · Version 2.0.0

A WhatsApp-inspired real-time messenger with email authentication, direct messaging, editable profiles, and full settings — built with React, Node.js, Express, Socket.io, and SQLite.

---

## 📁 Project Structure

```
chatsphere/
├── backend/                  # Node.js + Express API
│   ├── config/db.js          # SQLite connection & helpers
│   ├── middleware/auth.js    # JWT auth middleware
│   ├── routes/
│   │   ├── auth.js           # Login, register, refresh, logout
│   │   ├── users.js          # Profile, settings, password
│   │   ├── contacts.js       # Add/remove/block contacts
│   │   └── messages.js       # Conversations & DM messages
│   ├── scripts/seed.js       # Demo data seeder
│   ├── server.js             # Express + Socket.io entry point
│   ├── package.json
│   └── .env.example          # → copy to .env
├── frontend/                 # React + Vite SPA
│   ├── src/
│   │   ├── context/AuthContext.jsx   # Auth state & JWT management
│   │   ├── hooks/useSocket.js        # Socket.io hook
│   │   ├── utils/api.js              # Axios API client + auto-refresh
│   │   ├── pages/
│   │   │   ├── AuthPage.jsx          # Login / Register screen
│   │   │   └── ChatApp.jsx           # Main messenger UI
│   │   └── main.jsx                  # Router entry
│   ├── index.html
│   ├── vite.config.js        # Proxies /api and /socket.io → backend
│   └── package.json
└── database/
    └── schema.sql            # Full SQLite schema with indexes & seed
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ and **npm**
- No external database required (SQLite is built-in)

---

### 1. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment config
cp .env.example .env

# Seed demo data (creates database + demo users)
npm run seed

# Start the server (development)
npm run dev

# OR start for production
npm start
```

Backend runs on **http://localhost:5000**

---

### 2. Frontend Setup (new terminal)

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

Frontend runs on **http://localhost:5173**

> Vite proxies all `/api` and `/socket.io` requests to the backend automatically.

---

### 3. Open the app

Visit **http://localhost:5173** in your browser.

**Demo Credentials:**
| Name | Email | Password |
|------|-------|----------|
| Ibrahim | ibrahim@chatsphere.app | demo123 |
| Sarah Johnson | sarah@demo.app | demo123 |
| Ahmed Khan | ahmed@demo.app | demo123 |
| Lisa Chen | lisa@demo.app | demo123 |
| Marcus Williams | marcus@demo.app | demo123 |

---

## ✨ Features

### 🔐 Authentication
- Email + password registration and login
- JWT access tokens (15 min) + refresh tokens (7 days)
- Auto token refresh on expiry
- Secure logout with token invalidation

### 💬 Direct Messaging
- Real-time messaging via Socket.io
- Message status: Sent → Delivered → Read (✓ → ✓✓ → ✓✓ teal)
- Typing indicators
- Emoji picker
- Auto-reply simulation for demo
- Message history with pagination

### 👤 Profile
- Edit display name, bio, phone, status
- Status: Available / Busy / Away / Invisible
- Online/offline presence indicators

### ⚙️ Settings
- **Notifications**: message alerts, sound, preview, in-app
- **Privacy**: read receipts, online status, last seen, 2FA toggle
- **Appearance**: dark/light mode, font size, bubble style
- **Chats**: enter-to-send, auto-download, link previews
- **Account**: sign out, linked devices, storage info
- **Help & About**: version info, credits

### 🌐 Real-time (Socket.io)
- Online/offline presence
- Typing indicators
- Instant message delivery
- Message status updates

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/auth/me` | Get current user |

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users/search?q=` | Search users |
| GET | `/api/users/:id` | Get user profile |
| PATCH | `/api/users/me` | Update profile |
| PATCH | `/api/users/me/settings` | Update settings |
| PATCH | `/api/users/me/password` | Change password |

### Contacts
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/contacts` | List contacts |
| POST | `/api/contacts` | Add contact |
| DELETE | `/api/contacts/:id` | Remove contact |
| POST | `/api/contacts/:id/block` | Block user |
| POST | `/api/contacts/:id/unblock` | Unblock user |

### Messages
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/messages/conversations` | List conversations |
| GET | `/api/messages/conversations/with/:userId` | Get/create DM |
| GET | `/api/messages/:conversationId` | Get messages |
| POST | `/api/messages` | Send message |
| DELETE | `/api/messages/:id` | Delete message |
| PATCH | `/api/messages/:id/read` | Mark as read |

---

## 🗄️ Database Schema

8 tables:
- `users` — accounts with profile data
- `contacts` — relationships & blocks
- `conversations` — DM threads
- `conversation_members` — members + read cursors
- `messages` — message content & status
- `message_reads` — per-user read tracking
- `notifications` — push notification queue
- `user_settings` — per-user preferences
- `refresh_tokens` — JWT rotation

---

## 🏗️ Production Build

```bash
# Build frontend
cd frontend && npm run build

# Serve frontend from backend (add to server.js):
# app.use(express.static(path.join(__dirname, '../frontend/dist')));

# Set environment
NODE_ENV=production npm start
```

---

## ✦ Made by Ibrahim
**ChatSphere v2.0.0** — © 2025
