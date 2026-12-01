import { useState } from 'react'
import LoginModal from './Login.jsx'

function TreeGlobe() {
  return (
    <svg width="420" height="420" viewBox="0 0 400 400" role="img" aria-label="树洞与地球">
      <defs>
        <radialGradient id="globe" cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#2A5480" />
          <stop offset="60%" stopColor="#1A3B60" />
          <stop offset="100%" stopColor="#0F2A44" />
        </radialGradient>
        <linearGradient id="trunk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8C06A" />
          <stop offset="100%" stopColor="#BC842E" />
        </linearGradient>
        <radialGradient id="leaf" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#F0D08C" />
          <stop offset="100%" stopColor="#D49A38" />
        </radialGradient>
      </defs>

      {/* 地球 */}
      <circle cx="200" cy="268" r="106" fill="url(#globe)" stroke="rgba(212,154,56,0.45)" strokeWidth="2" />
      <ellipse cx="200" cy="268" rx="106" ry="38" fill="none" stroke="rgba(212,154,56,0.22)" strokeWidth="1.2" />
      <ellipse cx="200" cy="268" rx="62" ry="106" fill="none" stroke="rgba(212,154,56,0.22)" strokeWidth="1.2" />
      <ellipse cx="200" cy="268" rx="24" ry="106" fill="none" stroke="rgba(212,154,56,0.16)" strokeWidth="1.2" />
      <line x1="94" y1="268" x2="306" y2="268" stroke="rgba(212,154,56,0.16)" strokeWidth="1.2" />

      {/* 树洞光环 */}
      <ellipse cx="200" cy="200" rx="52" ry="18" fill="rgba(232,192,106,0.10)" />

      {/* 树干 */}
      <path d="M192 205 L192 120 Q192 100 200 96 Q208 100 208 120 L208 205 Z" fill="url(#trunk)" />
      {/* 树洞 */}
      <ellipse cx="200" cy="160" rx="8" ry="13" fill="#0F2A44" />
      <ellipse cx="200" cy="158" rx="4" ry="7" fill="rgba(232,192,106,0.5)" />

      {/* 树冠 */}
      <circle cx="163" cy="100" r="40" fill="url(#leaf)" opacity="0.95" />
      <circle cx="237" cy="100" r="40" fill="url(#leaf)" opacity="0.95" />
      <circle cx="200" cy="66" r="46" fill="url(#leaf)" />
      <circle cx="182" cy="86" r="10" fill="rgba(255,255,255,0.25)" />
      <circle cx="214" cy="62" r="12" fill="rgba(255,255,255,0.22)" />

      {/* 星点 */}
      <circle cx="86" cy="120" r="2" fill="var(--gold-soft)" opacity="0.7" />
      <circle cx="316" cy="150" r="2" fill="var(--gold-soft)" opacity="0.6" />
      <circle cx="70" cy="250" r="1.6" fill="var(--gold-soft)" opacity="0.5" />
      <circle cx="330" cy="300" r="1.6" fill="var(--gold-soft)" opacity="0.5" />
    </svg>
  )
}

export default function Welcome({ onLogin, go }) {
  const [showLogin, setShowLogin] = useState(false)

  return (
    <div className="welcome">
      <nav className="welcome-nav">
        <div className="welcome-nav-logo">
          <span className="logo-dot" />树洞存储
        </div>
        <div className="welcome-nav-links">
          <a href="#" onClick={(e) => e.preventDefault()}>问题反馈</a>
          <a href="#" onClick={(e) => e.preventDefault()}>客户端下载</a>
          <a href="#" onClick={(e) => e.preventDefault()}>个人中心</a>
          <button className="btn btn-primary btn-nav" onClick={() => setShowLogin(true)}>登录</button>
        </div>
      </nav>

      <div className="welcome-body">
        <div className="welcome-left">
          <h1 className="welcome-title">记录每一份热爱<br />让美好永远陪伴</h1>
          <p className="welcome-sub">
            为你电脑中的文件提供云备份、下载、分享等服务，帮你更便捷安全地管理数据。
          </p>
          <button className="btn btn-primary btn-hero" onClick={() => setShowLogin(true)}>去登录</button>
        </div>

        <div className="welcome-right">
          <TreeGlobe />
        </div>
      </div>

      <footer className="welcome-footer">© 2026 树洞存储 · 文件备份与分享</footer>

      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onSuccess={onLogin}
          onGoRegister={() => go('register')}
        />
      )}
    </div>
  )
}
