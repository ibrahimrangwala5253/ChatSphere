// src/pages/AuthPage.jsx
// ChatSphere — Made by Ibrahim

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode]       = useState('login');
  const [name, setName]       = useState('');
  const [email, setEmail]     = useState('');
  const [pass, setPass]       = useState('');
  const [showPw, setShowPw]   = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const submit = async () => {
    setError('');
    if (!email || !pass) return setError('Please fill in all fields.');
    if (pass.length < 6)  return setError('Password must be at least 6 characters.');
    if (mode === 'signup' && !name) return setError('Please enter your name.');
    setLoading(true);
    try {
      if (mode === 'login') await login(email, pass);
      else await register(name, email, pass);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inp = {
    width:'100%', padding:'12px 14px', borderRadius:10,
    background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)',
    color:'#dce8f5', fontSize:14, marginBottom:12, outline:'none',
    fontFamily:"'Outfit',sans-serif", transition:'border 0.2s',
  };
  const focus = e => e.target.style.border = '1px solid rgba(0,212,170,0.5)';
  const blur  = e => e.target.style.border = '1px solid rgba(255,255,255,0.1)';

  return (
    <div style={{ minHeight:'100vh', background:'#080d17', display:'flex',
      alignItems:'center', justifyContent:'center', fontFamily:"'Outfit',sans-serif",
      position:'relative', overflow:'hidden' }}>
      {/* glows */}
      {[['5%','10%','rgba(0,212,170,0.07)'],['auto','5%','rgba(56,189,248,0.06)']].map(([l,t,c],i)=>(
        <div key={i} style={{ position:'absolute', top:t, [i===0?'left':'right']:l,
          width:500, height:500, borderRadius:'50%', pointerEvents:'none',
          background:`radial-gradient(circle,${c} 0%,transparent 65%)` }}/>
      ))}

      <div style={{ width:400, padding:'38px 32px', borderRadius:20,
        background:'rgba(13,19,34,0.97)', border:'1px solid rgba(255,255,255,0.07)',
        boxShadow:'0 32px 80px rgba(0,0,0,0.6)', animation:'fadeUp 0.3s ease forwards' }}>

        <style>{`
          @keyframes fadeUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
          input::placeholder { color: rgba(255,255,255,0.22); }
        `}</style>

        {/* Logo */}
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ width:62, height:62, borderRadius:18, margin:'0 auto 14px',
            background:'linear-gradient(135deg,#00d4aa,#0284c7)',
            display:'flex', alignItems:'center', justifyContent:'center', fontSize:28 }}>💬</div>
          <div style={{ fontSize:24, fontWeight:700, color:'#dce8f5', letterSpacing:'-0.5px' }}>ChatSphere</div>
          <div style={{ fontSize:12, color:'#6b7a99', marginTop:3 }}>
            {mode === 'login' ? 'Welcome back! Sign in to continue.' : 'Create your free account'}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display:'flex', background:'rgba(255,255,255,0.04)', borderRadius:10, marginBottom:22, padding:3 }}>
          {['Sign In','Sign Up'].map((t, i) => (
            <button key={t} onClick={() => { setMode(i===0?'login':'signup'); setError(''); }}
              style={{ flex:1, padding:'8px 0', borderRadius:8, border:'none', cursor:'pointer',
                background: mode===(i===0?'login':'signup') ? 'rgba(0,212,170,0.18)' : 'transparent',
                color: mode===(i===0?'login':'signup') ? '#00d4aa' : '#6b7a99',
                fontSize:13, fontWeight:600, fontFamily:"'Outfit',sans-serif", transition:'all 0.15s' }}>
              {t}
            </button>
          ))}
        </div>

        {mode === 'login' && (
          <div style={{ padding:'9px 12px', borderRadius:9, marginBottom:16,
            background:'rgba(0,212,170,0.07)', border:'1px solid rgba(0,212,170,0.18)',
            fontSize:11, color:'#00d4aa', textAlign:'center', lineHeight:1.7 }}>
            <strong>Demo:</strong> ibrahim@chatsphere.app / demo123
          </div>
        )}

        {mode === 'signup' && (
          <input style={inp} placeholder="Full name" value={name}
            onChange={e => setName(e.target.value)} onFocus={focus} onBlur={blur}/>
        )}
        <input style={inp} type="email" placeholder="Email address" value={email}
          onChange={e => setEmail(e.target.value)} onFocus={focus} onBlur={blur}/>
        <div style={{ position:'relative', marginBottom:12 }}>
          <input style={{ ...inp, marginBottom:0, paddingRight:42 }}
            type={showPw ? 'text' : 'password'} placeholder="Password" value={pass}
            onChange={e => setPass(e.target.value)}
            onKeyDown={e => e.key==='Enter' && submit()}
            onFocus={focus} onBlur={blur}/>
          <button onClick={() => setShowPw(!showPw)}
            style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)',
              background:'none', border:'none', color:'#6b7a99', fontSize:15, cursor:'pointer' }}>
            {showPw ? '🙈' : '👁'}
          </button>
        </div>

        {error && <div style={{ color:'#f87171', fontSize:12, marginBottom:10, textAlign:'center' }}>{error}</div>}

        <button onClick={submit} disabled={loading}
          style={{ width:'100%', padding:13, borderRadius:11, border:'none',
            background: loading ? '#1a2840' : 'linear-gradient(135deg,#00d4aa,#0284c7)',
            color: loading ? '#3d5070' : '#001a14', fontSize:14, fontWeight:700,
            cursor: loading ? 'not-allowed' : 'pointer', transition:'all 0.2s',
            fontFamily:"'Outfit',sans-serif", letterSpacing:'0.2px' }}>
          {loading ? '⏳ Authenticating...' : mode==='login' ? '🚀 Sign In' : '✨ Create Account'}
        </button>

        <div style={{ textAlign:'center', fontSize:12, color:'#4a5568', marginTop:18 }}>
          {mode==='login' ? "Don't have an account? " : "Already have an account? "}
          <button onClick={() => { setMode(mode==='login'?'signup':'login'); setError(''); }}
            style={{ background:'none', border:'none', color:'#00d4aa', cursor:'pointer',
              fontSize:12, fontWeight:600, fontFamily:"'Outfit',sans-serif" }}>
            {mode==='login' ? 'Create one' : 'Sign in'}
          </button>
        </div>
      </div>

      {/* Watermark */}
      <div style={{ position:'fixed', right:-44, top:'50%', transform:'translateY(-50%) rotate(90deg)',
        fontSize:10, color:'rgba(255,255,255,0.06)', letterSpacing:4, fontWeight:600,
        pointerEvents:'none', whiteSpace:'nowrap', textTransform:'uppercase' }}>
        ✦ MADE BY IBRAHIM ✦ CHATSPHERE ✦ MADE BY IBRAHIM ✦
      </div>
    </div>
  );
}
