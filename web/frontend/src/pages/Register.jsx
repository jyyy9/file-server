import { useState } from 'react'
import { register, setToken, setUserInfo } from '../api.js'

export default function Register({ onSuccess, go }) {
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')

  const handleRegister = async () => {
    if (password !== confirm) {
      setError('两次密码不一致')
      return
    }
    try {
      const r = await register(phone, username, password)
      if (r.code === 0 && r.token) {
        setToken(r.token)
        setUserInfo({ username, phone })
        onSuccess()
      } else {
        setError(r.msg || '注册失败')
      }
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="register-page">
      <div className="register-card">
        <h2 className="register-title">注册</h2>
        <div className="field">
          <label>手机号</label>
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入手机号" />
        </div>
        <div className="field">
          <label>用户名</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="请输入用户名" />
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
