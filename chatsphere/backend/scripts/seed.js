// ─────────────────────────────────────────
// scripts/seed.js — Seed demo data
// ChatSphere — Made by Ibrahim
// ─────────────────────────────────────────
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { dbHelpers, getDb } = require('../config/db');

async function seed() {
  console.log('🌱 Seeding ChatSphere database...\n');
  getDb(); // init schema

  const pw = await bcrypt.hash('demo123', 10);

  const users = [
    { id: 'ibrahim01', email: 'ibrahim@chatsphere.app', name: 'Ibrahim',
      bio: 'ChatSphere Creator & Developer 🚀', phone: '+1 (555) 000-0001' },
    { id: 'demo_sarah', email: 'sarah@demo.app', name: 'Sarah Johnson',
      bio: 'Senior Product Designer @ Meta', phone: '+1 (555) 100-0001' },
    { id: 'demo_ahmed', email: 'ahmed@demo.app', name: 'Ahmed Khan',
      bio: 'Software Engineer @ Google', phone: '+1 (555) 100-0002' },
    { id: 'demo_lisa', email: 'lisa@demo.app', name: 'Lisa Chen',
      bio: 'Product Manager · Tech Corp', phone: '+1 (555) 100-0003' },
    { id: 'demo_marcus', email: 'marcus@demo.app', name: 'Marcus Williams',
      bio: 'Full Stack Developer', phone: '+1 (555) 100-0004' },
    { id: 'demo_priya', email: 'priya@demo.app', name: 'Priya Patel',
      bio: 'Data Science Lead', phone: '+1 (555) 100-0005' },
  ];

  for (const u of users) {
    try {
      dbHelpers.run(
        `INSERT OR IGNORE INTO users (id, email, password, name, bio, phone, status)
         VALUES (?, ?, ?, ?, ?, ?, 'available')`,
        [u.id, u.email, pw, u.name, u.bio, u.phone]
      );
      dbHelpers.run(
        'INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)', [u.id]
      );
      console.log(`  ✅ User: ${u.name} (${u.email})`);
    } catch (e) {
      console.log(`  ⚠️  Skip ${u.email}: ${e.message}`);
    }
  }

  // Add mutual contacts
  const pairs = [
    ['ibrahim01', 'demo_sarah'],
    ['ibrahim01', 'demo_ahmed'],
    ['ibrahim01', 'demo_lisa'],
    ['ibrahim01', 'demo_marcus'],
    ['ibrahim01', 'demo_priya'],
    ['demo_sarah', 'demo_ahmed'],
  ];
  for (const [a, b] of pairs) {
    try {
      dbHelpers.run('INSERT OR IGNORE INTO contacts (user_id, contact_id) VALUES (?, ?)', [a, b]);
      dbHelpers.run('INSERT OR IGNORE INTO contacts (user_id, contact_id) VALUES (?, ?)', [b, a]);
    } catch {}
  }

  // Seed a conversation + messages between Ibrahim and Sarah
  const convId = uuidv4();
  try {
    dbHelpers.tx(() => {
      dbHelpers.run('INSERT OR IGNORE INTO conversations (id) VALUES (?)', [convId]);
      dbHelpers.run('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, 'ibrahim01']);
      dbHelpers.run('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, 'demo_sarah']);

      const msgs = [
        { from: 'demo_sarah', text: 'Hey Ibrahim! How is ChatSphere coming along? 😊' },
        { from: 'ibrahim01', text: "It's going amazing! Dark mode looks stunning 🔥" },
        { from: 'demo_sarah', text: 'Absolutely love the new design. The teal accents are 🔑' },
        { from: 'ibrahim01', text: 'Thanks Sarah! Really proud of this build 😄' },
        { from: 'demo_sarah', text: 'Can I get early access? 👀' },
      ];

      for (const m of msgs) {
        dbHelpers.run(
          'INSERT OR IGNORE INTO messages (id, conversation_id, sender_id, content, type) VALUES (?, ?, ?, ?, ?)',
          [uuidv4(), convId, m.from, m.text, 'text']
        );
      }
    });
    console.log('\n  💬 Seeded demo conversation (Ibrahim ↔ Sarah)');
  } catch (e) {
    console.log('  ⚠️  Could not seed conversation:', e.message);
  }

  console.log('\n✅ Seed complete! Login with any user using password: demo123\n');
  process.exit(0);
}

seed().catch(e => { console.error(e); process.exit(1); });
