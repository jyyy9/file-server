import { useState, useEffect, useRef } from 'react'
import { listFiles, getUserInfo, getAvatar, setAvatar, maskPhone } from '../api.js'

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

export default function Profile({ go }) {
  const [files, setFiles] = useState([])
  const [avatar, setAvatarState] = useState(getAvatar())
  const fileInput = useRef(null)
  const userInfo = getUserInfo()

  const phone = userInfo.phone || ''
  const username = userInfo.username || ''
  const displayName = phone ? maskPhone(phone) : (username || '用户')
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
              <div className="profile-phone">{phone ? maskPhone(phone) : '未绑定手机号'}</div>
              <div className="profile-username">用户名：{username || '未设置'}</div>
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
          <h2 className="profile-section-title">快捷入口</h2>
          <div className="profile-grid">
            <div className="profile-item" onClick={() => go('main')}>📁 我的文件</div>
            <div className="profile-item" onClick={() => go('main')}>🗑 回收站</div>
            <div className="profile-item" onClick={() => go('main')}>⬆ 上传文件</div>
          </div>
        </section>

        <p className="profile-note">头像保存在本地浏览器；绑定/修改手机号写入数据库需要后端接口。</p>
      </div>
    </div>
  )
}
