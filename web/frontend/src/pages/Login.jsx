import { useState } from 'react'
import { loginPhone, loginUser, sendSms, updatePhone, setToken, setUserInfo } from '../api.js'

export default function LoginModal({ onClose, onSuccess, onGoRegister }) {
  const [tab, setTab] = useState('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [error, setError] = useState('')
  const [needBindPhone, setNeedBindPhone] = useState(false)

  const handleSendSms = async () => {
    try {
      await sendSms(phone)
      setError('验证码已发送（演示环境：请查看服务端日志）')
      let n = 60
      setCountdown(n)
      const timer = setInterval(() => {
        n -= 1
        setCountdown(n)
        if (n <= 0) clearInterval(timer)
      }, 1000)
    } catch (e) {
      setError(e.message)
    }
  }

  const handleLogin = async () => {
    try {
      const r = tab === 'phone'
        ? await loginPhone(phone, code)
        : await loginUser(username, password)
      if (r.code === 0 && r.token) {
        setToken(r.token)
        setUserInfo({ username, phone })
        if (tab === 'user' && r.has_phone === 0) {
          setNeedBindPhone(true)
          setError('')
        } else {
          onSuccess()
        }
      } else {
        setError(r.msg || '登录失败')
      }
    } catch (e) {
      setError(e.message)
    }
  }

  const handleBindPhone = async () => {
    try {
      const r = await updatePhone(phone, code)
      if (r.code === 0) {
        setUserInfo({ username, phone })
        onSuccess()
      } else {
        setError(r.msg || '绑定失败')
      }
    } catch (e) {
      setError(e.message)
    }
  }

  if (needBindPhone) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <h2 className="modal-title">首次登录需绑定手机号</h2>
          <div className="field">
            <label>手机号</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入手机号" />
          </div>
          <div className="field">
            <label>验证码</label>
            <div className="row">
              <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
              <button className="btn btn-ghost" onClick={handleSendSms} disabled={countdown > 0}>
                {countdown > 0 ? countdown + 's' : '获取验证码'}
              </button>
            </div>
          </div>
          <div className="error">{error}</div>
          <button className="btn btn-primary btn-block" onClick={handleBindPhone}>绑定并登录</button>
        </div>
      </div>
    )
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">登录</h2>
        <div className="tabs">
          <button className={'tab' + (tab === 'phone' ? ' active' : '')} onClick={() => setTab('phone')}>手机号登录</button>
          <button className={'tab' + (tab === 'user' ? ' active' : '')} onClick={() => setTab('user')}>用户名密码</button>
        </div>

        {tab === 'phone' ? (
          <>
            <div className="field">
              <label>手机号</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入手机号" />
            </div>
            <div className="field">
              <label>验证码</label>
              <div className="row">
                <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
                <button className="btn btn-ghost" onClick={handleSendSms} disabled={countdown > 0}>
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
