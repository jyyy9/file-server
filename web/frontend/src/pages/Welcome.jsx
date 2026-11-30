import { useState } from 'react'
import LoginModal from './Login.jsx'

export default function Welcome({ onLogin, go }) {
  const [showLogin, setShowLogin] = useState(false)

  return (
    <div className="welcome">
      <div className="welcome-left">
        <h1 className="welcome-title">记录每一份热爱<br />让美好永远陪伴</h1>
        <p className="welcome-sub">
          为你电脑中的文件提供云备份、下载、分享等服务，帮你更便捷安全地管理数据。
        </p>
        <button className="btn btn-primary" onClick={() => setShowLogin(true)}>去登录</button>
      </div>

      <div className="welcome-right">
        <svg width="340" height="340" viewBox="0 0 340 340" fill="none" role="img" aria-label="可爱小星球">
          <defs>
            <radialGradient id="planet" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#2ee6ff" />
              <stop offset="100%" stopColor="#2563eb" />
            </radialGradient>
          </defs>
          <ellipse cx="170" cy="170" rx="150" ry="58" transform="rotate(-18 170 170)" stroke="#00d4ff" strokeOpacity="0.3" strokeWidth="3" strokeDasharray="8 10" />
          <circle cx="170" cy="170" r="92" fill="url(#planet)" />
          <circle cx="170" cy="170" r="92" stroke="#7dd3fc" strokeOpacity="0.6" strokeWidth="2" />
          <circle cx="142" cy="150" r="9" fill="#04121f" />
          <circle cx="198" cy="150" r="9" fill="#04121f" />
          <circle cx="145" cy="147" r="3" fill="#ffffff" />
          <circle cx="201" cy="147" r="3" fill="#ffffff" />
          <path d="M140 185 Q170 212 200 185" stroke="#04121f" strokeWidth="6" strokeLinecap="round" fill="none" />
          <circle cx="120" cy="178" r="10" fill="#ff9ecd" opacity="0.7" />
          <circle cx="220" cy="178" r="10" fill="#ff9ecd" opacity="0.7" />
        </svg>
      </div>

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
