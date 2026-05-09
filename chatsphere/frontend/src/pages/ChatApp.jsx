// src/pages/ChatApp.jsx
// ChatSphere — Made by Ibrahim

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../hooks/useSocket';
import { messagesAPI, contactsAPI, usersAPI } from '../utils/api';

// ── Themes ───────────────────────────────
const DARK = {
  bg:'#080d17', sidebar:'#0d1322', card:'#111a2c', inputBg:'#0a1120',
  border:'#1a2840', divider:'rgba(255,255,255,0.06)',
  accent:'#00d4aa', accentGlow:'rgba(0,212,170,0.14)',
  text:'#dce8f5', sub:'#7a8faa', muted:'#3d5070',
  sentBg:'linear-gradient(135deg,#00c49a,#0284c7)', sentText:'#e0fff8',
  recvBg:'#111a2c', recvBorder:'#1a2840',
  danger:'#f87171', online:'#4ade80',
};
const LIGHT = {
  bg:'#eef2f7', sidebar:'#ffffff', card:'#ffffff', inputBg:'#f4f7fb',
  border:'#e0e9f4', divider:'rgba(0,0,0,0.06)',
  accent:'#009e80', accentGlow:'rgba(0,158,128,0.1)',
  text:'#192030', sub:'#5a6e88', muted:'#b0c0d4',
  sentBg:'linear-gradient(135deg,#009e80,#0284c7)', sentText:'#ffffff',
  recvBg:'#edf2f8', recvBorder:'#d8e6f2',
  danger:'#ef4444', online:'#22c55e',
};

// ── Helpers ───────────────────────────────
const GRAD_BG=['#6d28d9','#0891b2','#b45309','#be123c','#065f46','#7c3aed','#b91c1c','#0d9488'];
const avatarBg = n => GRAD_BG[(n||'?').charCodeAt(0) % GRAD_BG.length];
const initials  = n => (n||'?').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase();
const nowTime   = () => new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const genId     = () => Math.random().toString(36).slice(2,10);

const AUTO_REPLIES = [
  'Got it! 👍','Sounds great!','Thanks for letting me know 😊',
  'Interesting! Tell me more 🤔','Awesome! 🎉','On it! 💪','Makes sense!',
  "Let's do it 🚀",'Perfect timing!','Sure thing! ✅',
];

// ── Avatar ────────────────────────────────
const Avatar = ({ name, size=42, online, sx={} }) => (
  <div style={{ position:'relative', display:'inline-flex', flexShrink:0, ...sx }}>
    <div style={{ width:size, height:size, borderRadius:'50%', background:avatarBg(name),
      display:'flex', alignItems:'center', justifyContent:'center',
      fontSize:size*0.36, fontWeight:700, color:'#fff', flexShrink:0 }}>
      {initials(name)}
    </div>
    {online !== undefined && (
      <div style={{ position:'absolute', bottom:size*0.04, right:size*0.04,
        width:size*0.27, height:size*0.27, borderRadius:'50%',
        background: online ? '#4ade80' : '#64748b',
        border:`${Math.max(2,size*0.06)}px solid transparent` }}/>
    )}
  </div>
);

// ── Toggle ────────────────────────────────
const Toggle = ({ checked, onChange }) => (
  <div onClick={() => onChange(!checked)} style={{ position:'relative', width:44, height:24,
    borderRadius:12, background: checked ? '#00d4aa' : '#2a3a55', cursor:'pointer',
    transition:'background 0.2s', flexShrink:0 }}>
    <div style={{ position:'absolute', width:18, height:18, top:3, borderRadius:'50%',
      background:'#fff', transition:'transform 0.2s',
      transform: checked ? 'translateX(20px)' : 'translateX(3px)' }}/>
  </div>
);

// ── Sidebar ───────────────────────────────
const Sidebar = ({ T, conversations, contacts, activeConvId, onSelect, user, view, setView, typing }) => {
  const [q, setQ] = useState('');
  const items = view === 'chats' ? conversations : contacts;
  const filtered = items.filter(c =>
    (c.other_user_name || c.name || '').toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div style={{ width:280, minWidth:280, height:'100%', background:T.sidebar,
      borderRight:`1px solid ${T.border}`, display:'flex', flexDirection:'column' }}>
      {/* Header */}
      <div style={{ padding:'13px 13px 10px', borderBottom:`1px solid ${T.divider}` }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:32, height:32, borderRadius:9, fontSize:16,
              background:'linear-gradient(135deg,#00d4aa,#0284c7)',
              display:'flex', alignItems:'center', justifyContent:'center' }}>💬</div>
            <span style={{ fontSize:16, fontWeight:700, color:T.text }}>ChatSphere</span>
          </div>
          <button onClick={() => setView('profile')} style={{ background:'none', border:'none', cursor:'pointer' }}>
            <Avatar name={user.name} size={32} online={true}/>
          </button>
        </div>
        <div style={{ position:'relative' }}>
          <span style={{ position:'absolute', left:9, top:'50%', transform:'translateY(-50%)',
            fontSize:12, color:T.sub, pointerEvents:'none' }}>🔍</span>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search..."
            style={{ width:'100%', padding:'7px 9px 7px 28px', borderRadius:9,
              background:T.inputBg, border:`1px solid ${T.border}`,
              color:T.text, fontSize:12, outline:'none', fontFamily:"'Outfit',sans-serif" }}/>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', borderBottom:`1px solid ${T.divider}` }}>
        {['chats','contacts'].map(v => (
          <button key={v} onClick={() => setView(v)}
            style={{ flex:1, padding:'9px 0', background:'none', border:'none', cursor:'pointer',
              color: view===v ? T.accent : T.sub, fontSize:12, fontWeight: view===v ? 700 : 400,
              fontFamily:"'Outfit',sans-serif",
              borderBottom: view===v ? `2px solid ${T.accent}` : '2px solid transparent' }}>
            {v === 'chats' ? '💬 Chats' : '👥 Contacts'}
          </button>
        ))}
      </div>

      {/* List */}
      <div style={{ flex:1, overflowY:'auto' }}>
        {filtered.length === 0 && (
          <div style={{ padding:'28px 16px', textAlign:'center', color:T.sub, fontSize:12 }}>
            {view === 'chats' ? 'No conversations yet.\nMessage someone from Contacts!' : 'No contacts found.'}
          </div>
        )}
        {filtered.map(item => {
          const isConv = !!item.other_user_id;
          const name   = isConv ? item.other_user_name  : item.name;
          const isOnline = isConv ? !!item.other_user_online : !!item.is_online;
          const convId = item.id;
          const isTyping = typing[convId];

          return (
            <div key={item.id}
              onClick={() => onSelect(item)}
              style={{ display:'flex', alignItems:'center', padding:'9px 12px', gap:9,
                cursor:'pointer', borderLeft:`2px solid ${activeConvId===convId ? T.accent : 'transparent'}`,
                background: activeConvId===convId ? T.accentGlow : 'transparent',
                transition:'all 0.12s' }}
              onMouseEnter={e => { if(activeConvId!==convId) e.currentTarget.style.background=T.accentGlow+'88'; }}
              onMouseLeave={e => { if(activeConvId!==convId) e.currentTarget.style.background='transparent'; }}>
              <Avatar name={name} size={42} online={isOnline}/>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:13, fontWeight:600, color:T.text,
                    overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:130 }}>
                    {name}
                  </span>
                  {isConv && item.last_message_at && (
                    <span style={{ fontSize:10, color:T.sub }}>
                      {new Date(item.last_message_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
                    </span>
                  )}
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:2 }}>
                  <span style={{ fontSize:11, color:T.sub, overflow:'hidden', textOverflow:'ellipsis',
                    whiteSpace:'nowrap', maxWidth:160, fontStyle: isTyping ? 'italic' : 'normal',
                    color: isTyping ? T.accent : T.sub }}>
                    {isTyping ? '✏️ typing...' : (isConv ? (item.last_message||'Say hello!') : (item.bio||''))}
                  </span>
                  {isConv && item.unread_count > 0 && (
                    <span style={{ background:T.accent, color:'#001a14', borderRadius:10,
                      fontSize:10, fontWeight:700, padding:'2px 5px', minWidth:17,
                      textAlign:'center', flexShrink:0 }}>
                      {item.unread_count}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom nav */}
      <div style={{ borderTop:`1px solid ${T.divider}`, display:'flex', padding:'5px 0' }}>
        {[['chats','💬','Chats'],['contacts','👥','People'],['profile','👤','Profile'],['settings','⚙️','Settings']].map(([v,e,l]) => (
          <button key={v} onClick={() => setView(v)}
            style={{ flex:1, background:'none', border:'none', padding:'7px 0', cursor:'pointer',
              display:'flex', flexDirection:'column', alignItems:'center', gap:2,
              color: view===v ? T.accent : T.sub, fontFamily:"'Outfit',sans-serif", fontSize:17 }}>
            <span>{e}</span>
            <span style={{ fontSize:9, fontWeight:500 }}>{l}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ── ChatWindow ────────────────────────────
const ChatWindow = ({ T, convId, otherUser, currentUserId, socket }) => {
  const [messages, setMessages] = useState([]);
  const [inp, setInp]           = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [loading, setLoading]   = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef  = useRef(null);
  const typingTimer = useRef(null);

  const EMOJIS = ['😊','😂','❤️','🔥','👍','🎉','😍','🤔','👏','💯','🙌','😅','🥳','✨','🚀','🎯','🌟','😎','🤩','💬'];

  // Load messages
  useEffect(() => {
    if (!convId) return;
    setLoading(true);
    messagesAPI.getMessages(convId)
      .then(r => { setMessages(r.data.messages || []); })
      .catch(() => {})
      .finally(() => setLoading(false));
    socket.joinConv(convId);
    return () => socket.leaveConv(convId);
  }, [convId]);

  // Real-time: new messages
  useEffect(() => {
    const handler = msg => {
      if (msg.conversation_id !== convId) return;
      setMessages(p => [...p.filter(m => m.id !== msg.id), msg]);
      bottomRef.current?.scrollIntoView({ behavior:'smooth' });
      messagesAPI.markRead(msg.id).catch(() => {});
      socket.delivered(msg.id);
    };
    return () => {};
  }, [convId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior:'smooth' });
  }, [messages]);

  const handleInpChange = e => {
    setInp(e.target.value);
    socket.typingStart(convId);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socket.typingStop(convId), 1500);
  };

  const send = async () => {
    if (!inp.trim()) return;
    const text = inp.trim();
    setInp(''); setShowEmoji(false);
    socket.typingStop(convId);

    // Optimistic
    const optId = 'opt_' + genId();
    const optMsg = { id:optId, content:text, sender_id:currentUserId,
      sender_name:'You', status:'sending', created_at:new Date().toISOString() };
    setMessages(p => [...p, optMsg]);

    try {
      const { data } = await messagesAPI.send({ conversationId:convId, content:text });
      setMessages(p => p.map(m => m.id===optId ? data.message : m));

      // Simulate reply
      setTimeout(() => {
        const reply = {
          id: genId(), conversation_id: convId,
          content: AUTO_REPLIES[Math.floor(Math.random()*AUTO_REPLIES.length)],
          sender_id: otherUser.id, sender_name: otherUser.name,
          status:'delivered', created_at: new Date().toISOString(),
        };
        setMessages(p => [...p, reply]);
      }, 800 + Math.random()*600);
    } catch {
      setMessages(p => p.filter(m => m.id !== optId));
    }
  };

  if (loading) return (
    <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center',
      background:T.bg, color:T.sub, fontSize:14 }}>Loading messages...</div>
  );

  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', height:'100%', background:T.bg }}>
      {/* Header */}
      <div style={{ padding:'11px 17px', borderBottom:`1px solid ${T.border}`,
        display:'flex', alignItems:'center', justifyContent:'space-between',
        background:T.card, flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', gap:11 }}>
          <Avatar name={otherUser.name} size={40} online={!!otherUser.is_online}/>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:T.text }}>{otherUser.name}</div>
            <div style={{ fontSize:11, color: isTyping ? T.accent : (otherUser.is_online ? T.online : T.sub) }}>
              {isTyping ? '✏️ typing...' : (otherUser.is_online ? '🟢 Online' : 'Offline')}
            </div>
          </div>
        </div>
        <div style={{ display:'flex', gap:3 }}>
          {['📞','🎥','🔍','⋯'].map(ic => (
            <button key={ic} title={ic}
              style={{ width:35, height:35, borderRadius:'50%', background:'transparent',
                border:'none', fontSize:15, cursor:'pointer', color:T.sub }}
              onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.08)'}
              onMouseLeave={e => e.currentTarget.style.background='transparent'}>
              {ic}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex:1, overflowY:'auto', padding:'14px 17px', display:'flex', flexDirection:'column', gap:3 }}>
        {messages.map((m, i) => {
          const me = m.sender_id === currentUserId;
          const showAv = !me && (i===0 || messages[i-1]?.sender_id !== m.sender_id);
          return (
            <div key={m.id} style={{ display:'flex', justifyContent: me?'flex-end':'flex-start',
              alignItems:'flex-end', gap:7, marginBottom:1,
              animation:'fadeIn 0.18s ease forwards' }}>
              <style>{`@keyframes fadeIn{from{opacity:0;transform:scale(0.95)}to{opacity:1;transform:scale(1)}}`}</style>
              {!me && <div style={{ width:28, flexShrink:0 }}>
                {showAv && <Avatar name={m.sender_name} size={28}/>}
              </div>}
              <div style={{ maxWidth:'62%' }}>
                <div style={{ padding:'9px 13px',
                  borderRadius: me ? '17px 17px 4px 17px' : '17px 17px 17px 4px',
                  background: me ? T.sentBg : T.recvBg,
                  border: me ? 'none' : `1px solid ${T.recvBorder}`,
                  color: me ? T.sentText : T.text,
                  fontSize:13, lineHeight:1.55, wordBreak:'break-word',
                  opacity: m.status==='sending' ? 0.7 : 1 }}>
                  {m.content}
                </div>
                <div style={{ fontSize:10, color:T.sub, marginTop:2,
                  textAlign: me?'right':'left', paddingLeft: me?0:3, paddingRight: me?3:0 }}>
                  {new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
                  {me && ' '}
                  {me && <span style={{ color: m.status==='read' ? T.accent : T.sub }}>
                    {m.status==='read' ? '✓✓' : m.status==='delivered' ? '✓✓' : m.status==='sending' ? '⌛' : '✓'}
                  </span>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef}/>
      </div>

      {/* Emoji */}
      {showEmoji && (
        <div style={{ padding:'9px 13px', borderTop:`1px solid ${T.border}`,
          display:'flex', gap:6, flexWrap:'wrap', background:T.card, flexShrink:0 }}>
          {EMOJIS.map(e => (
            <button key={e} onClick={() => setInp(p => p+e)}
              style={{ background:'none', border:'none', fontSize:19, cursor:'pointer',
                padding:'4px', borderRadius:7 }}>
              {e}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div style={{ padding:'10px 13px', borderTop:`1px solid ${T.border}`,
        display:'flex', gap:8, alignItems:'flex-end', background:T.card, flexShrink:0 }}>
        <button onClick={() => setShowEmoji(!showEmoji)}
          style={{ width:36, height:36, borderRadius:'50%', border:'none', cursor:'pointer',
            background: showEmoji ? T.accentGlow : 'transparent', fontSize:18,
            color: showEmoji ? T.accent : T.sub, flexShrink:0, transition:'all 0.12s' }}>
          😊
        </button>
        <textarea value={inp} onChange={handleInpChange} rows={1}
          placeholder={`Message ${otherUser.name}...`}
          onKeyDown={e => { if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();} }}
          style={{ flex:1, padding:'9px 13px', borderRadius:18, resize:'none', outline:'none',
            background:T.inputBg, border:`1px solid ${T.border}`, color:T.text,
            fontSize:13, lineHeight:1.55, maxHeight:88, fontFamily:"'Outfit',sans-serif" }}/>
        <button onClick={send}
          style={{ width:38, height:38, borderRadius:'50%', border:'none', flexShrink:0,
            background: inp.trim() ? 'linear-gradient(135deg,#00d4aa,#0284c7)' : 'rgba(255,255,255,0.06)',
            color: inp.trim() ? '#001a14' : T.sub, fontSize:15, cursor: inp.trim()?'pointer':'default',
            transition:'all 0.15s', display:'flex', alignItems:'center', justifyContent:'center' }}>
          ➤
        </button>
      </div>
    </div>
  );
};

// ── Profile Editor ─────────────────────────
const ProfileEditor = ({ T, user, updateUser }) => {
  const [form,  setForm]  = useState({ name:user.name||'', bio:user.bio||'', phone:user.phone||'', status:user.status||'available' });
  const [saved, setSaved] = useState(false);
  const [err,   setErr]   = useState('');

  const save = async () => {
    setErr('');
    try {
      const { data } = await usersAPI.updateMe(form);
      updateUser(data.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to save');
    }
  };

  const inp = { width:'100%', padding:'11px 13px', borderRadius:10,
    background:T.inputBg, border:`1px solid ${T.border}`, color:T.text,
    fontSize:13, marginBottom:14, outline:'none', fontFamily:"'Outfit',sans-serif" };
  const lbl = { fontSize:11, color:T.sub, fontWeight:600, textTransform:'uppercase',
    letterSpacing:'0.8px', display:'block', marginBottom:6 };

  return (
    <div style={{ flex:1, background:T.bg, overflowY:'auto' }}>
      <div style={{ maxWidth:500, margin:'0 auto', padding:'26px 22px' }}>
        <h2 style={{ fontSize:20, fontWeight:700, color:T.text, marginBottom:24 }}>👤 Edit Profile</h2>
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', marginBottom:26, gap:9 }}>
          <Avatar name={form.name} size={84}/>
          <div style={{ fontSize:17, fontWeight:700, color:T.text }}>{form.name}</div>
          <div style={{ fontSize:12, color:T.sub }}>{user.email}</div>
        </div>
        <div style={{ marginBottom:18 }}>
          <span style={lbl}>Status</span>
          <div style={{ display:'flex', gap:7, flexWrap:'wrap' }}>
            {[['available','🟢 Available'],['busy','🔴 Busy'],['away','🟡 Away'],['invisible','⚫ Invisible']].map(([v,l]) => (
              <button key={v} onClick={() => setForm(p=>({...p,status:v}))}
                style={{ padding:'7px 13px', borderRadius:20, cursor:'pointer',
                  border:`1px solid ${form.status===v ? T.accent : T.border}`,
                  background: form.status===v ? T.accentGlow : T.card,
                  color: form.status===v ? T.accent : T.sub,
                  fontSize:12, fontWeight: form.status===v ? 600 : 400, fontFamily:"'Outfit',sans-serif" }}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <label style={lbl}>Display Name</label>
        <input style={inp} value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))}/>
        <label style={lbl}>Bio</label>
        <input style={inp} value={form.bio} onChange={e=>setForm(p=>({...p,bio:e.target.value}))}/>
        <label style={lbl}>Phone</label>
        <input style={inp} value={form.phone} onChange={e=>setForm(p=>({...p,phone:e.target.value}))}/>
        <label style={lbl}>Email (cannot change)</label>
        <input style={{...inp,opacity:0.5,cursor:'not-allowed'}} value={user.email} readOnly/>
        {err && <div style={{color:T.danger,fontSize:12,marginBottom:10}}>{err}</div>}
        <button onClick={save} style={{ width:'100%', padding:13, borderRadius:11, border:'none',
          background: saved ? '#059669' : 'linear-gradient(135deg,#00d4aa,#0284c7)',
          color: saved ? '#fff' : '#001a14', fontSize:14, fontWeight:700, cursor:'pointer',
          fontFamily:"'Outfit',sans-serif", transition:'all 0.2s' }}>
          {saved ? '✅ Saved!' : '💾 Save Changes'}
        </button>
      </div>
    </div>
  );
};

// ── Settings ──────────────────────────────
const SettingsPanel = ({ T, theme, setTheme, user, onLogout }) => {
  const [sec, setSec] = useState('notifications');
  const [s, setS]     = useState({ notifs:true, sound:true, preview:true, receipts:true,
    online:true, enterSend:true, autoDownload:true, linkPrev:true,
    fontSize:'medium', lastSeen:'Everyone', twofa:false, bubbleStyle:'rounded' });
  const upd = (k,v) => {
    setS(p => ({...p,[k]:v}));
    usersAPI.updateSettings({[k]:v}).catch(()=>{});
  };

  const SECTIONS=[['notifications','🔔 Notifications'],['privacy','🔒 Privacy'],
    ['appearance','🎨 Appearance'],['chats','💬 Chats'],
    ['account','👤 Account'],['help','❓ Help']];

  const Row = ({label,sub,right}) => (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
      padding:'13px 0', borderBottom:`1px solid ${T.divider}` }}>
      <div>
        <div style={{ fontSize:13, color:T.text, fontWeight:500 }}>{label}</div>
        {sub && <div style={{ fontSize:11, color:T.sub, marginTop:2 }}>{sub}</div>}
      </div>
      <div style={{ flexShrink:0, marginLeft:12 }}>{right}</div>
    </div>
  );

  const renderSec = () => {
    if (sec==='notifications') return <>
      <Row label="Message Notifications" sub="Get notified for new messages" right={<Toggle checked={s.notifs} onChange={v=>upd('notifs',v)}/>}/>
      <Row label="Message Preview" sub="Show message content in notification" right={<Toggle checked={s.preview} onChange={v=>upd('preview',v)}/>}/>
      <Row label="Sound Alerts" sub="Play sound for incoming messages" right={<Toggle checked={s.sound} onChange={v=>upd('sound',v)}/>}/>
      <Row label="In-App Notifications" sub="Alerts while using the app" right={<Toggle checked={s.notifs} onChange={v=>upd('notifs',v)}/>}/>
    </>;
    if (sec==='privacy') return <>
      <Row label="Read Receipts" sub="Let others know you've read messages" right={<Toggle checked={s.receipts} onChange={v=>upd('receipts',v)}/>}/>
      <Row label="Online Status" sub="Show when you're active" right={<Toggle checked={s.online} onChange={v=>upd('online',v)}/>}/>
      <Row label="Two-Factor Auth" sub="Extra account security" right={<Toggle checked={s.twofa} onChange={v=>upd('twofa',v)}/>}/>
      <Row label="Last Seen" sub="Who can see your activity" right={
        <select value={s.lastSeen} onChange={e=>upd('lastSeen',e.target.value)}
          style={{ background:T.inputBg, border:`1px solid ${T.border}`, color:T.text,
            padding:'6px 9px', borderRadius:8, fontSize:12, outline:'none', fontFamily:"'Outfit',sans-serif" }}>
          <option>Everyone</option><option>Contacts only</option><option>Nobody</option>
        </select>}/>
    </>;
    if (sec==='appearance') return <>
      <Row label="Dark Mode" sub="Toggle dark/light theme" right={<Toggle checked={theme==='dark'} onChange={v=>setTheme(v?'dark':'light')}/>}/>
      <div style={{ padding:'13px 0', borderBottom:`1px solid ${T.divider}` }}>
        <div style={{ fontSize:13, color:T.text, fontWeight:500, marginBottom:10 }}>Font Size</div>
        <div style={{ display:'flex', gap:8 }}>
          {['small','medium','large'].map(sz => (
            <button key={sz} onClick={()=>upd('fontSize',sz)}
              style={{ padding:'6px 14px', borderRadius:8, cursor:'pointer',
                border:`1px solid ${s.fontSize===sz ? T.accent : T.border}`,
                background: s.fontSize===sz ? T.accentGlow : T.card,
                color: s.fontSize===sz ? T.accent : T.sub,
                fontSize:12, fontFamily:"'Outfit',sans-serif", textTransform:'capitalize' }}>
              {sz}
            </button>
          ))}
        </div>
      </div>
    </>;
    if (sec==='chats') return <>
      <Row label="Enter to Send" sub="Press Enter to send (Shift+Enter for newline)" right={<Toggle checked={s.enterSend} onChange={v=>upd('enterSend',v)}/>}/>
      <Row label="Auto-Download Media" sub="Download images automatically" right={<Toggle checked={s.autoDownload} onChange={v=>upd('autoDownload',v)}/>}/>
      <Row label="Link Previews" sub="Show previews for URLs" right={<Toggle checked={s.linkPrev} onChange={v=>upd('linkPrev',v)}/>}/>
    </>;
    if (sec==='account') return <>
      <div style={{ display:'flex', alignItems:'center', gap:12, padding:'14px 0', borderBottom:`1px solid ${T.divider}` }}>
        <Avatar name={user.name} size={52}/>
        <div>
          <div style={{ fontSize:15, fontWeight:700, color:T.text }}>{user.name}</div>
          <div style={{ fontSize:12, color:T.sub }}>{user.email}</div>
        </div>
      </div>
      <Row label="Linked Devices" sub="Manage connected devices" right={<span style={{fontSize:12,color:T.accent}}>1 device ›</span>}/>
      <Row label="Storage Used" sub="ChatSphere data on this device" right={<span style={{fontSize:12,color:T.sub}}>24.8 MB</span>}/>
      <div style={{ marginTop:22, display:'flex', flexDirection:'column', gap:10 }}>
        <button onClick={onLogout}
          style={{ padding:12, borderRadius:10, border:`1px solid ${T.danger}`,
            background:`rgba(248,113,113,0.07)`, color:T.danger, fontSize:13, fontWeight:700,
            cursor:'pointer', fontFamily:"'Outfit',sans-serif" }}>
          🚪 Sign Out
        </button>
      </div>
    </>;
    if (sec==='help') return (
      <div>
        {[['📖','FAQ','Find answers to common questions'],
          ['💬','Contact Support','Get help from our team'],
          ['🐛','Report a Bug','Help us improve ChatSphere'],
          ['🔄','Check for Updates','Current version: 2.0.0']].map(([e,t,s]) => (
          <div key={t} style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
            padding:'12px 0', borderBottom:`1px solid ${T.divider}`, cursor:'pointer' }}>
            <div style={{ display:'flex', alignItems:'center', gap:11 }}>
              <span style={{ fontSize:18 }}>{e}</span>
              <div>
                <div style={{ fontSize:13, color:T.text, fontWeight:500 }}>{t}</div>
                <div style={{ fontSize:11, color:T.sub }}>{s}</div>
              </div>
            </div>
            <span style={{ color:T.sub }}>›</span>
          </div>
        ))}
        <div style={{ marginTop:24, textAlign:'center', padding:22, borderRadius:12,
          background:T.card, border:`1px solid ${T.border}` }}>
          <div style={{ fontSize:26 }}>💬</div>
          <div style={{ fontSize:15, fontWeight:700, color:T.text, marginTop:8 }}>ChatSphere v2.0.0</div>
          <div style={{ fontSize:12, color:T.accent, marginTop:6, fontWeight:600 }}>✦ Made by Ibrahim ✦</div>
          <div style={{ fontSize:10, color:T.muted, marginTop:4 }}>© 2025 All rights reserved</div>
        </div>
      </div>
    );
    return null;
  };

  return (
    <div style={{ flex:1, display:'flex', background:T.bg, overflow:'hidden' }}>
      <div style={{ width:190, borderRight:`1px solid ${T.border}`, background:T.card,
        display:'flex', flexDirection:'column', overflowY:'auto', flexShrink:0 }}>
        <div style={{ padding:'16px 13px 11px', fontSize:15, fontWeight:700, color:T.text }}>⚙️ Settings</div>
        {SECTIONS.map(([id,l]) => (
          <button key={id} onClick={() => setSec(id)}
            style={{ display:'block', width:'100%', padding:'10px 13px', background: sec===id ? T.accentGlow : 'transparent',
              border:'none', borderLeft:`3px solid ${sec===id ? T.accent : 'transparent'}`,
              color: sec===id ? T.accent : T.sub, fontSize:12, fontWeight: sec===id ? 700 : 400,
              cursor:'pointer', textAlign:'left', fontFamily:"'Outfit',sans-serif", transition:'all 0.12s' }}>
            {l}
          </button>
        ))}
      </div>
      <div style={{ flex:1, overflowY:'auto', padding:'20px 24px', minWidth:0 }}>
        {renderSec()}
      </div>
    </div>
  );
};

// ── Welcome ───────────────────────────────
const Welcome = ({ T, user }) => (
  <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center',
    justifyContent:'center', background:T.bg, textAlign:'center', padding:40 }}>
    <div style={{ fontSize:56, marginBottom:12 }}>💬</div>
    <div style={{ fontSize:21, fontWeight:700, color:T.text }}>Welcome, {user.name}!</div>
    <div style={{ fontSize:13, color:T.sub, maxWidth:300, lineHeight:1.7, marginTop:8 }}>
      Select a conversation from the sidebar or start a new chat from Contacts.
    </div>
    <div style={{ display:'flex', gap:10, marginTop:16, flexWrap:'wrap', justifyContent:'center' }}>
      {['🔒 Encrypted','⚡ Real-time','🌍 Cross-platform'].map(f => (
        <div key={f} style={{ padding:'7px 14px', borderRadius:20,
          background:T.card, border:`1px solid ${T.border}`, fontSize:11, color:T.sub }}>
          {f}
        </div>
      ))}
    </div>
    <div style={{ marginTop:20, fontSize:11, color:T.muted }}>Made by Ibrahim ✦ ChatSphere v2.0</div>
  </div>
);

// ── Main ChatApp ──────────────────────────
export default function ChatApp() {
  const { user, token, logout, updateUser } = useAuth();
  const [theme, setTheme]         = useState('dark');
  const [view,  setView]          = useState('chats');
  const [conversations, setConvs] = useState([]);
  const [contacts, setContacts]   = useState([]);
  const [activeConvId, setActiveConvId]   = useState(null);
  const [activeOtherUser, setActiveOther] = useState(null);
  const [typing, setTyping]       = useState({});

  const T = theme === 'dark' ? DARK : LIGHT;

  const socket = useSocket(token, {
    onMessage: msg => {
      setConvs(p => p.map(c => c.id === msg.conversation_id
        ? { ...c, last_message: msg.content, last_message_at: msg.created_at,
            unread_count: c.id !== activeConvId ? (c.unread_count||0)+1 : 0 }
        : c
      ));
    },
    onTypingStart: ({ userId, conversationId }) => {
      if (userId !== user.id) setTyping(p => ({...p, [conversationId]: true}));
    },
    onTypingStop: ({ userId, conversationId }) => {
      if (userId !== user.id) setTyping(p => ({...p, [conversationId]: false}));
    },
    onUserOnline:  ({ userId }) => {
      setContacts(p => p.map(c => c.id===userId ? {...c, is_online:1} : c));
      setConvs(p => p.map(c => c.other_user_id===userId ? {...c, other_user_online:1} : c));
    },
    onUserOffline: ({ userId }) => {
      setContacts(p => p.map(c => c.id===userId ? {...c, is_online:0} : c));
      setConvs(p => p.map(c => c.other_user_id===userId ? {...c, other_user_online:0} : c));
    },
  });

  // Load conversations & contacts
  useEffect(() => {
    messagesAPI.getConversations().then(r => setConvs(r.data.conversations||[])).catch(()=>{});
    contactsAPI.list().then(r => setContacts(r.data.contacts||[])).catch(()=>{});
  }, []);

  const handleSelect = async item => {
    // item can be a conversation or a contact
    setActiveConvId(null); setActiveOther(null);
    try {
      const userId = item.other_user_id || item.id;
      const { data } = await messagesAPI.getOrCreateDM(userId);
      setActiveConvId(data.conversationId);
      setActiveOther(data.otherUser);
      setView('chats');

      // Add to conversations list if not there
      setConvs(p => {
        if (p.find(c => c.id === data.conversationId)) return p;
        return [{ id: data.conversationId, other_user_id: data.otherUser.id,
          other_user_name: data.otherUser.name,
          other_user_online: data.otherUser.is_online, unread_count:0,
          last_message:'', last_message_at: null }, ...p];
      });
    } catch {}
  };

  return (
    <div style={{ display:'flex', height:'100vh', width:'100vw', background:T.bg,
      fontFamily:"'Outfit',sans-serif", overflow:'hidden', color:T.text }}>
      <Sidebar T={T} conversations={conversations} contacts={contacts}
        activeConvId={activeConvId} onSelect={handleSelect}
        user={user} view={view} setView={setView} typing={typing}/>

      <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0, overflow:'hidden' }}>
        {view==='profile'
          ? <ProfileEditor T={T} user={user} updateUser={updateUser}/>
          : view==='settings'
          ? <SettingsPanel T={T} theme={theme} setTheme={setTheme} user={user} onLogout={logout}/>
          : activeConvId && activeOtherUser
          ? <ChatWindow T={T} convId={activeConvId} otherUser={activeOtherUser}
              currentUserId={user.id} socket={socket}/>
          : <Welcome T={T} user={user}/>
        }
      </div>

      {/* Watermark */}
      <div style={{ position:'fixed', right:-46, top:'50%',
        transform:'translateY(-50%) rotate(90deg)', fontSize:9,
        color: theme==='dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
        letterSpacing:5, fontWeight:700, pointerEvents:'none',
        whiteSpace:'nowrap', textTransform:'uppercase', zIndex:9999 }}>
        ✦ MADE BY IBRAHIM ✦ CHATSPHERE ✦ MADE BY IBRAHIM ✦
      </div>
    </div>
  );
}
