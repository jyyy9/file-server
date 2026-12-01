import { useState, useEffect, useRef } from 'react'
import {
  listFiles, getUserInfo, getAvatar, setAvatar, maskPhone,
  sendSms, updatePhone, updateUsername, setUserInfo,
} from '../api.js'

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

export default function Profile({ go }) {
  const [files, setFiles] = useState([])
  const [avatar, setAvatarState] = useState(getAvatar())
  const [userInfo, setUserInfoState] = useState(getUserInfo())
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [newUsername, setNewUsername] = useState('')
  const [msg, setMsg] = useState('')
  const fileInput = useRef(null)

  const hasPhone = !!userInfo.phone
  const displayName = userInfo.phone ? maskPhone(userInfo.phone) : (userInfo.username || '用户')
  const totalSize = files.reduce((s, f) => s + Number(f.filesize || 0), 0)

  useEffect(() => {
    listFiles().then(setFiles).catch(() => {})
  }, [])

  const handleAvatar = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => { setAvatar(reader.result); setAvatarState(reader.result) }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleSendSms = async () => {
    try {
      await sendSms(phone)
      setMsg('验证码已发送（演示环境：请查看服务端日志）')
      let n = 60
      setCountdown(n)
      const timer = setInterval(() => {
        n -= 1
        setCountdown(n)
        if (n <= 0) clearInterval(timer)
      }, 1000)
    } catch (e) { setMsg(e.message) }
  }

  const handleBindPhone = async () => {
    try {
      const r = await updatePhone(phone, code)
      if (r.code === 0) {
        const next = { ...userInfo, phone }
        setUserInfo(next)
        setUserInfoState(next)
        setMsg('手机号绑定成功')
      } else {
        setMsg(r.msg || '绑定失败')
      }
    } catch (e) { setMsg(e.message) }
  }

  const handleUpdateUsername = async () => {
    try {
      const r = await updateUsername(newUsername)
      if (r.code === 0) {
        const next = { ...userInfo, username: newUsername }
        setUserInfo(next)
        setUserInfoState(next)
        setMsg('用户名修改成功')
      } else {
        setMsg(r.msg || '修改失败')
      }
    } catch (e) { setMsg(e.message) }
  }

  return (
    <div className="profile-page">
      <header className="profile-topbar">
        <div className="logo">树洞存储</div>
        <div className="spacer" />
        <button className="btn btn-ghost" onClick={() => go('main')}>返回网盘</button>
      </header>

      <section className="profile-banner">
        <h1 className="profile-banner-title">个人中心</h1>
        <p className="profile-banner-sub">管理你的账号与存储</p>
      </section>

      <div className="profile-container">
        <section className="profile-card">
          <div className="profile-card-left">
            <div className="profile-avatar" onClick={() => fileInput.current.click()} title="点击更换头像">
              {avatar ? <img src={avatar} alt="头像" /> : <span>{displayName.slice(0, 1)}</span>}
              <div className="profile-avatar-edit">更换</div>
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={handleAvatar} />
            <div className="profile-id">
              <div className="profile-phone">{userInfo.phone ? maskPhone(userInfo.phone) : '未绑定手机号'}</div>
              <div className="profile-username">用户名：{userInfo.username || '未设置'}</div>
            </div>
          </div>
          <div className="profile-card-right">
            <div className="profile-stat">
              <div className="profile-stat-num">{files.length}</div>
              <div className="profile-stat-label">文件数</div>
            </div>
            <div className="profile-stat">
              <div className="profile-stat-num">{formatSize(totalSize)}</div>
              <div className="profile-stat-label">已用空间</div>
            </div>
          </div>
        </section>

        <section className="profile-section">
          <h2 className="profile-section-title">账号设置</h2>
          <div className="profile-form">
            <div className="field">
              <label>手机号</label>
              {hasPhone ? (
                <div className="profile-bound">已绑定 {maskPhone(userInfo.phone)}</div>
              ) : (
                <>
                  <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入手机号" />
                  <div className="row" style={{ marginTop: 8 }}>
                    <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
                    <button className="btn btn-ghost" onClick={handleSendSms} disabled={countdown > 0}>
                      {countdown > 0 ? countdown + 's' : '获取验证码'}
                    </button>
                  </div>
                  <button className="btn btn-primary btn-block" onClick={handleBindPhone}>绑定手机号</button>
                </>
              )}
            </div>

            <div className="field">
              <label>修改用户名（仅数字、字母、下划线）</label>
              <input className="input" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="请输入新用户名" />
              <button className="btn btn-primary btn-block" onClick={handleUpdateUsername}>保存用户名</button>
            </div>
            <div className="error">{msg}</div>
          </div>
        </section>

        <section className="profile-section">
          <h2 className="profile-section-title">快捷入口</h2>
          <div className="profile-grid">
            <div className="profile-item" onClick={() => go('main')}>📁 我的文件</div>
            <div className="profile-item" onClick={() => go('main')}>🗑 回收站</div>
            <div className="profile-item" onClick={() => go('main')}>⬆ 上传文件</div>
          </div>
        </section>

        <p className="profile-note">头像保存在本地浏览器；手机号/用户名修改会写入后端数据库。</p>
      </div>
    </div>
  )
}
