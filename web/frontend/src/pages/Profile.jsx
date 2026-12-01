import { useState, useEffect, useRef } from 'react'
import {
  listFiles, getUserInfo, getAvatar, setAvatar, maskPhone,
  sendSms, updatePhone, updateUsername, setUserInfo,
} from '../api.js'

const MAX_CAPACITY = 1024 * 1024 * 1024 // 免费用户 1GB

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
  const [editing, setEditing] = useState(false)
  const [msg, setMsg] = useState('')
  const [showVip, setShowVip] = useState(false)
  const fileInput = useRef(null)

  const hasPhone = !!userInfo.phone
  const displayName = userInfo.phone ? maskPhone(userInfo.phone) : (userInfo.username || '用户')
  const totalSize = files.reduce((s, f) => s + Number(f.filesize || 0), 0)
  const usedPercent = Math.min(100, Math.round((totalSize / MAX_CAPACITY) * 100))
  const overLimit = totalSize >= MAX_CAPACITY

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
        setUserInfo(next); setUserInfoState(next)
        setMsg('手机号绑定成功')
      } else setMsg(r.msg || '绑定失败')
    } catch (e) { setMsg(e.message) }
  }

  const handleUpdateUsername = async () => {
    try {
      const r = await updateUsername(newUsername)
      if (r.code === 0) {
        const next = { ...userInfo, username: newUsername }
        setUserInfo(next); setUserInfoState(next)
        setEditing(false)
        setMsg('用户名修改成功')
      } else setMsg(r.msg || '修改失败')
    } catch (e) { setMsg(e.message) }
  }

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div className="profile-header-bar">
          <div className="logo">树洞存储</div>
          <button className="btn btn-ghost" onClick={() => go('main')}>返回网盘</button>
        </div>

        <div className="profile-header-main">
          <div className="profile-header-left">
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
          <div className="profile-header-right">
            <div className="profile-stat"><b>{files.length}</b> 文件数</div>
            <div className="profile-stat"><b>{formatSize(totalSize)}</b> 已用空间</div>
          </div>
        </div>

        <div className="capacity">
          <div className="capacity-text">容量：{formatSize(totalSize)} / 1GB</div>
          <div className="capacity-bar"><div className="capacity-fill" style={{ width: usedPercent + '%' }} /></div>
          {overLimit && (
            <div className="capacity-warn">存储已满，请升级 VIP 扩容 <button className="vip-link" onClick={() => setShowVip(true)}>升级VIP</button></div>
          )}
        </div>
      </header>

      <div className="profile-content">
        <section className="profile-section">
          <h2 className="profile-section-title">账号设置</h2>
          <div className="account-list">
            <div className="account-row">
              <div className="account-label">手机号</div>
              <div className="account-value">
                {hasPhone ? (
                  <span className="account-bound">{maskPhone(userInfo.phone)}</span>
                ) : (
                  <>
                    <div className="row">
                      <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入手机号" />
                      <button className="btn btn-ghost" onClick={handleSendSms} disabled={countdown > 0}>
                        {countdown > 0 ? countdown + 's' : '获取验证码'}
                      </button>
                    </div>
                    <div className="row" style={{ marginTop: 8 }}>
                      <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
                      <button className="btn btn-primary btn-sm" onClick={handleBindPhone}>绑定手机号</button>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="account-row">
              <div className="account-label">用户名</div>
              <div className="account-value">
                {editing ? (
                  <div className="username-edit">
                    <input className="input" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="仅数字、字母、下划线" />
                    <div className="username-edit-actions">
                      <button className="btn btn-primary btn-sm" onClick={handleUpdateUsername}>保存</button>
                    </div>
                  </div>
                ) : (
                  <span>{userInfo.username || '未设置'}</span>
                )}
              </div>
              <button className="icon-btn" title="修改用户名" onClick={() => { setNewUsername(userInfo.username || ''); setEditing(!editing) }}>
                {editing ? '×' : '✏️'}
              </button>
            </div>
          </div>
          <div className="error">{msg}</div>
        </section>

        <section className="profile-section">
          <h2 className="profile-section-title">快捷入口</h2>
          <div className="profile-grid">
            <div className="profile-item" onClick={() => go('main')}>📁 我的文件</div>
            <div className="profile-item" onClick={() => go('main')}>🗑 回收站</div>
            <div className="profile-item" onClick={() => go('main')}>⬆ 上传文件</div>
          </div>
        </section>

        <p className="profile-note">免费用户容量 1GB；头像保存在本地浏览器，手机号/用户名修改会写入后端数据库。</p>
      </div>

      {showVip && (
        <div className="modal-overlay" onClick={() => setShowVip(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">升级 VIP</h2>
            <p style={{ color: '#9fb3d1', lineHeight: 1.7 }}>
              免费用户容量上限 1GB，升级 VIP 可扩容。<br />
              （演示项目，VIP 支付功能未接入）
            </p>
            <button className="btn btn-primary btn-block" onClick={() => setShowVip(false)}>知道了</button>
          </div>
        </div>
      )}
    </div>
  )
}
