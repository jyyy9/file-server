import { useState, useEffect, useRef } from 'react'
import {
  listFiles, getUserInfo, getProfile, getAvatar, setAvatar, maskPhone,
  sendSms, updatePhone, updateUsername, setUserInfo,
} from '../api.js'

const MAX_CAPACITY = 1024 * 1024 * 1024 // 免费用户 1GB

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

function PencilIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  )
}

function StorageIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
    </svg>
  )
}

function DiskIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 10h20" />
      <circle cx="7" cy="15" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <circle cx="9" cy="10" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  )
}

function MailIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  )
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
  const [floatMsg, setFloatMsg] = useState('')
  const fileInput = useRef(null)

  const hasPhone = !!userInfo.phone
  const displayName = userInfo.phone ? maskPhone(userInfo.phone) : (userInfo.username || '用户')
  const totalSize = files.reduce((s, f) => s + Number(f.filesize || 0), 0)
  const usedPercent = Math.min(100, Math.round((totalSize / MAX_CAPACITY) * 100))
  const overLimit = totalSize >= MAX_CAPACITY

  useEffect(() => {
    listFiles().then(setFiles).catch(() => {})
    getProfile()
      .then((info) => { console.log('[profile] 后端资料:', info); setUserInfoState(info) })
      .catch((e) => console.warn('[profile] 获取资料失败:', e))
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
        {/* 山形底纹：横向拉伸铺满（三角形拉伸不影响观感） */}
        <svg className="profile-mountains" viewBox="0 0 1200 340" preserveAspectRatio="none">
          <g fill="rgba(232,192,106,0.10)">
            <path d="M40 340 L120 296 L200 340 Z" />
            <path d="M160 340 L225 308 L290 340 Z" />
          </g>
          <g fill="rgba(232,192,106,0.12)">
            <path d="M400 340 L480 292 L560 340 Z" />
            <path d="M530 340 L600 306 L670 340 Z" />
          </g>
          <g fill="rgba(232,192,106,0.15)">
            <path d="M880 340 L950 298 L1020 340 Z" />
            <path d="M1000 340 L1065 310 L1130 340 Z" />
          </g>
        </svg>

        {/* 星星装饰：固定像素尺寸 + 百分比定位，保持原比例 */}
        <span className="deco-star" style={{ left: '9%', top: '20%', width: 3, height: 3 }} />
        <span className="deco-star" style={{ left: '26%', top: '46%', width: 2, height: 2 }} />
        <span className="deco-star" style={{ left: '43%', top: '16%', width: 2, height: 2 }} />
        <span className="deco-star" style={{ left: '68%', top: '30%', width: 3, height: 3 }} />
        <span className="deco-star" style={{ left: '78%', top: '56%', width: 2, height: 2 }} />
        <span className="deco-shooting" style={{ left: '48%', top: '14%' }} />

        <div className="profile-header-inner">
          <div className="profile-header-top">
            <h1 className="profile-header-title">个人中心</h1>

            <div className="profile-user">
              <div className="profile-user-row">
                <div className="profile-avatar" onClick={() => fileInput.current.click()} title="点击更换头像">
                  {avatar ? <img src={avatar} alt="头像" /> : <span>{displayName.slice(0, 1)}</span>}
                  <div className="profile-avatar-edit">更换</div>
                </div>
                <input ref={fileInput} type="file" accept="image/*" hidden onChange={handleAvatar} />
                <div className="profile-id">
                  <div className="profile-phone">{displayName}</div>
                  <div className="profile-username">用户名：{userInfo.username || '未设置'}</div>
                </div>
              </div>

              <div className="profile-capacity">
                <div className="capacity-text">容量：{formatSize(totalSize)} / 1GB</div>
                <div className="capacity-bar"><div className="capacity-fill" style={{ width: usedPercent + '%' }} /></div>
                {overLimit ? (
                  <div className="capacity-note warn">
                    存储已满，请升级 VIP 扩容
                    <button className="vip-link" onClick={() => setShowVip(true)}>升级VIP</button>
                  </div>
                ) : (
                  <div className="capacity-note">免费用户最大 1GB，升级 VIP 可扩容</div>
                )}
              </div>
            </div>
          </div>

          <button className="profile-back" onClick={() => go('main')}>← 返回网盘</button>
        </div>
      </header>

      <main className="profile-main">
        <section className="stat-card">
          <div className="stat-col">
            <FolderIcon />
            <div className="stat-num">{files.length}</div>
            <div className="stat-label">文件数</div>
          </div>
          <div className="stat-col">
            <StorageIcon />
            <div className="stat-num">{formatSize(totalSize)}</div>
            <div className="stat-label">已用空间</div>
          </div>
          <div className="stat-col">
            <DiskIcon />
            <div className="stat-num">1 GB</div>
            <div className="stat-label">总容量</div>
          </div>
        </section>

        <section className="profile-card">
          <h2 className="card-title">账号设置</h2>

          <div className="form-row">
            <div className="form-label">手机号</div>
            <div className="form-value">
              {hasPhone ? (
                <span className="value-text">{maskPhone(userInfo.phone)}</span>
              ) : (
                <div className="bind-phone">
                  <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入手机号" />
                  <div className="row">
                    <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
                    <button className="btn btn-ghost btn-sm" onClick={handleSendSms} disabled={countdown > 0}>
                      {countdown > 0 ? countdown + 's' : '获取验证码'}
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={handleBindPhone}>绑定</button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-label">用户名</div>
            <div className="form-value">
              {editing ? (
                <div className="username-edit">
                  <input className="input" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="仅数字、字母、下划线" />
                  <div className="username-edit-actions">
                    <button className="btn btn-primary btn-sm" onClick={handleUpdateUsername}>保存</button>
                  </div>
                </div>
              ) : (
                <span className="value-text">{userInfo.username || '未设置'}</span>
              )}
            </div>
            <button className="icon-btn" title="修改用户名" onClick={() => { setNewUsername(userInfo.username || ''); setEditing(!editing) }}>
              <PencilIcon />
            </button>
          </div>

          <div className="error">{msg}</div>
        </section>

        <p className="profile-note">免费用户容量 1GB；头像保存在本地浏览器，手机号/用户名修改会写入后端数据库。</p>
      </main>

      <div className="float-btns">
        <button className="float-circle" onClick={() => setFloatMsg('在线反馈功能未接入（演示）')}>
          <ChatIcon /> <span className="float-text">在线反馈</span>
        </button>
        <button className="float-circle" onClick={() => setFloatMsg('联系我们功能未接入（演示）')}>
          <MailIcon /> <span className="float-text">联系我们</span>
        </button>
      </div>

      {showVip && (
        <div className="modal-overlay" onClick={() => setShowVip(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">升级 VIP</h2>
            <p style={{ color: 'var(--text-3)', lineHeight: 1.7 }}>免费用户容量上限 1GB，升级 VIP 可扩容。<br />（演示项目，VIP 支付功能未接入）</p>
            <button className="btn btn-primary btn-block" onClick={() => setShowVip(false)}>知道了</button>
          </div>
        </div>
      )}

      {floatMsg && (
        <div className="modal-overlay" onClick={() => setFloatMsg('')}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">提示</h2>
            <p style={{ color: 'var(--text-3)', lineHeight: 1.7 }}>{floatMsg}</p>
            <button className="btn btn-primary btn-block" onClick={() => setFloatMsg('')}>知道了</button>
          </div>
        </div>
      )}
    </div>
  )
}
