import { useState } from 'react'
import { loginEmail, loginUser, sendCode, setToken, setUserInfo } from '../api.js'

export default function LoginModal({ onClose, onSuccess, onGoRegister }) {
  const [tab, setTab] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [error, setError] = useState('')

  const handleSendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('请输入正确的邮箱'); return }
    try {
      const r = await sendCode(email)
      setError(r.msg || '验证码已发送')
      let n = 60
      setCountdown(n)
      const timer = setInterval(() => {
        n -= 1
        setCountdown(n)
        if (n <= 0) clearInterval(timer)
      }, 1000)
    } catch (e) { setError(e.message) }
  }

  const handleLogin = async () => {
    try {
      const r = tab === 'email'
        ? await loginEmail(email, code)
        : await loginUser(username, password)
      if (r.code === 0 && r.token) {
        setToken(r.token)
        setUserInfo({ username: r.username || username, email: r.email || email, phone: r.phone || '' })
        onSuccess()
      } else {
        setError(r.msg || '登录失败')
      }
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">登录树洞存储</h2>
        <div className="tabs">
          <button className={'tab' + (tab === 'email' ? ' active' : '')} onClick={() => setTab('email')}>邮箱验证码</button>
          <button className={'tab' + (tab === 'user' ? ' active' : '')} onClick={() => setTab('user')}>用户名密码</button>
        </div>

        {tab === 'email' ? (
          <>
            <div className="field">
              <label>邮箱</label>
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="请输入邮箱" />
            </div>
            <div className="field">
              <label>验证码</label>
              <div className="row">
                <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
                <button className="btn btn-ghost" onClick={handleSendCode} disabled={countdown > 0}>
                  {countdown > 0 ? countdown + 's' : '获取验证码'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="field">
              <label>用户名</label>
              <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="请输入用户名" />
            </div>
            <div className="field">
              <label>密码</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" />
            </div>
          </>
        )}

        <div className="error">{error}</div>
        <button className="btn btn-primary btn-block" onClick={handleLogin}>登录</button>
        <div className="auth-link">没有账号？<button onClick={onGoRegister}>去注册</button></div>
      </div>
    </div>
  )
}
