import { useState } from 'react'
import LoginModal from './Login.jsx'
import { LogoMark } from '../icons.jsx'

function TreeGlobe() {
  return (
    <svg width="500" height="500" viewBox="0 0 400 400" role="img" aria-label="树洞与地球">
      <defs>
        <radialGradient id="globe" cx="36%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#DFF3FF" />
          <stop offset="100%" stopColor="#B8E0F9" />
        </radialGradient>
        <linearGradient id="trunk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2F7AB1" />
          <stop offset="100%" stopColor="#163A5F" />
        </linearGradient>
        <radialGradient id="leaf" cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#DFF3FF" />
          <stop offset="100%" stopColor="#B8E0F9" />
        </radialGradient>
      </defs>

      {/* 柔光底 */}
      <ellipse cx="200" cy="330" rx="150" ry="26" fill="#DFF3FF" opacity="0.7" />

      {/* 地球 */}
      <circle cx="200" cy="266" r="104" fill="url(#globe)" stroke="#B8E0F9" strokeWidth="3" />
      <ellipse cx="200" cy="266" rx="104" ry="37" fill="none" stroke="#B8E0F9" strokeWidth="1.6" />
      <ellipse cx="200" cy="266" rx="61" ry="104" fill="none" stroke="#B8E0F9" strokeWidth="1.6" />
      <ellipse cx="200" cy="266" rx="24" ry="104" fill="none" stroke="#DFF3FF" strokeWidth="1.4" />
      <line x1="96" y1="266" x2="304" y2="266" stroke="#DFF3FF" strokeWidth="1.4" />

      {/* 树洞光环 */}
      <ellipse cx="200" cy="198" rx="52" ry="18" fill="#DFF3FF" opacity="0.9" />

      {/* 树干 */}
      <path d="M192 204 L192 120 Q192 100 200 96 Q208 100 208 120 L208 204 Z" fill="url(#trunk)" />
      {/* 树洞 */}
      <ellipse cx="200" cy="160" rx="8" ry="13" fill="#163A5F" />
      <ellipse cx="200" cy="158" rx="4" ry="7" fill="#B8E0F9" />

      {/* 树冠 */}
      <circle cx="163" cy="100" r="40" fill="url(#leaf)" stroke="#B8E0F9" strokeWidth="2" />
      <circle cx="237" cy="100" r="40" fill="url(#leaf)" stroke="#B8E0F9" strokeWidth="2" />
      <circle cx="200" cy="66" r="46" fill="url(#leaf)" stroke="#B8E0F9" strokeWidth="2" />
      <circle cx="182" cy="86" r="10" fill="#FFFFFF" opacity="0.85" />
      <circle cx="214" cy="62" r="12" fill="#FFFFFF" opacity="0.8" />

      {/* 漂浮小圆点 */}
      <circle cx="86" cy="130" r="4" fill="#B8E0F9" opacity="0.8" />
      <circle cx="318" cy="150" r="5" fill="#DFF3FF" />
      <circle cx="70" cy="250" r="3" fill="#B8E0F9" opacity="0.7" />
      <circle cx="332" cy="300" r="4" fill="#DFF3FF" />
    </svg>
  )
}

export default function Welcome({ onLogin, go }) {
  const [showLogin, setShowLogin] = useState(false)

  return (
    <div className="welcome">
      <nav className="welcome-nav">
        <div className="welcome-nav-logo">
          <LogoMark size={30} />树洞存储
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
