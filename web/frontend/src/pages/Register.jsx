import { useState } from 'react'
import { register, sendCode, setToken, setUserInfo } from '../api.js'

export default function Register({ onSuccess, go }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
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

  const handleRegister = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('请输入正确的邮箱'); return }
    if (!code) { setError('请输入验证码'); return }
    if (!username) { setError('请输入用户名'); return }
    if (!password) { setError('请输入密码'); return }
    if (password !== confirm) { setError('两次密码不一致'); return }
    try {
      const r = await register(email, code, username, password)
      if (r.code === 0 && r.token) {
        setToken(r.token)
        setUserInfo({ username: r.username || username, email: r.email || email })
        onSuccess()
      } else {
        setError(r.msg || '注册失败')
      }
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="register-page">
      <div className="register-card">
        <h2 className="register-title">注册树洞存储</h2>
        <div className="field">
          <label>邮箱</label>
          <div className="row">
            <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="用于接收验证码" />
            <button className="btn btn-ghost" onClick={handleSendCode} disabled={countdown > 0}>
              {countdown > 0 ? countdown + 's' : '获取验证码'}
            </button>
          </div>
        </div>
        <div className="field">
          <label>验证码</label>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
        </div>
        <div className="field">
          <label>用户名</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="用于登录，注册后可在个人中心修改" />
        </div>
        <div className="field">
          <label>密码</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" />
        </div>
        <div className="field">
          <label>确认密码</label>
          <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="请再次输入密码" />
        </div>
        <div className="error">{error}</div>
        <button className="btn btn-primary btn-block" onClick={handleRegister}>注册</button>
        <div className="auth-link"><button onClick={() => go('welcome')}>已有账号？去登录</button></div>
      </div>
    </div>
  )
}
