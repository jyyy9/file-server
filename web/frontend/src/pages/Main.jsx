import { useState, useEffect, useRef } from 'react'
import {
  listFiles, listDeletedFiles, upload, downloadFile,
  removeFile, restoreFile, clearToken, getUserInfo,
  getAvatar, maskPhone,
} from '../api.js'

const CATEGORIES = [
  { name: '首页', icon: '🏠' },
  { name: '图片', icon: '🖼' },
  { name: '视频', icon: '▶' },
  { name: '文档', icon: '📄' },
  { name: '其它', icon: '📦' },
]
const IMG = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'ico']
const VID = ['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm']
const DOC = ['doc', 'docx', 'pdf', 'txt', 'md', 'xls', 'xlsx', 'ppt', 'pptx', 'csv']
const MAX_CAPACITY = 1024 * 1024 * 1024

function ext(name) { return (String(name).split('.').pop() || '').toLowerCase() }
function categoryOf(name) {
  const e = ext(name)
  if (IMG.includes(e)) return '图片'
  if (VID.includes(e)) return '视频'
  if (DOC.includes(e)) return '文档'
  return '其它'
}
function fileIcon(name) {
  const e = ext(name)
  if (IMG.includes(e)) return '🖼'
  if (VID.includes(e)) return '🎬'
  if (['pdf'].includes(e)) return '📕'
  if (['doc', 'docx'].includes(e)) return '📘'
  if (['xls', 'xlsx', 'csv'].includes(e)) return '📗'
  if (['ppt', 'pptx'].includes(e)) return '📙'
  if (['zip', 'rar', '7z'].includes(e)) return '🗜'
  return '📄'
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

export default function Main({ go }) {
  const [files, setFiles] = useState([])
  const [deleted, setDeleted] = useState([])
  const [active, setActive] = useState('首页')
  const [uploading, setUploading] = useState(null)
  const [error, setError] = useState('')
  const [showMenu, setShowMenu] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [avatar] = useState(getAvatar())
  const fileInput = useRef(null)

  const userInfo = getUserInfo()
  const displayName = userInfo.phone ? maskPhone(userInfo.phone) : (userInfo.username || '用户')
  const totalSize = files.reduce((s, f) => s + Number(f.filesize || 0), 0)
  const usedPercent = Math.min(100, Math.round((totalSize / MAX_CAPACITY) * 100))

  const handleError = (e) => {
    console.error('[main] 错误:', e)
    if (e && e.status === 401) {
      clearToken()
      go('welcome')
    } else {
      setError(e && e.message ? e.message : String(e))
    }
  }

  const refresh = async () => {
    try { setFiles(await listFiles()) } catch (e) { handleError(e) }
  }
  const refreshDeleted = async () => {
    try { setDeleted(await listDeletedFiles()) } catch (e) { handleError(e) }
  }
  useEffect(() => { refresh(); refreshDeleted() }, [])

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading({ name: file.name, progress: 0 })
    try {
      await upload(file, (loaded, total) =>
        setUploading({ name: file.name, progress: Math.round((loaded / total) * 100) }))
      setUploading(null)
      refresh()
    } catch (err) {
      handleError(err)
      setUploading(null)
    }
    e.target.value = ''
  }

  const handleDownload = (f) => downloadFile(f.id, f.filename).catch(handleError)
  const handleRemove = async (f) => {
    try { await removeFile(f.id); refresh(); refreshDeleted() } catch (e) { handleError(e) }
  }
  const handleRestore = async (f) => {
    try { await restoreFile(f.id); refresh(); refreshDeleted() } catch (e) { handleError(e) }
  }
  const logout = () => { clearToken(); go('welcome') }

  const isRecycle = active === '回收站'
  const base = isRecycle
    ? deleted
    : files.filter((f) => active === '首页' || categoryOf(f.filename) === active)
  const shown = keyword
    ? base.filter((f) => f.filename.toLowerCase().includes(keyword.toLowerCase()))
    : base

  return (
    <div className="main">
      <aside className="sidebar">
        <div className="logo"><span className="logo-dot" />树洞存储</div>
        <nav>
          {CATEGORIES.map((n) => (
            <div
              key={n.name}
              className={'nav-item' + (active === n.name ? ' active' : '')}
              onClick={() => setActive(n.name)}
            >
              <span className="nav-icon">{n.icon}</span>{n.name}
            </div>
          ))}
          <div className={'nav-item' + (isRecycle ? ' active' : '')} onClick={() => setActive('回收站')}>
            <span className="nav-icon">🗑</span>回收站
          </div>
        </nav>
        <div className="sidebar-capacity">
          <div className="sidebar-capacity-text">{formatSize(totalSize)} / 1GB</div>
          <div className="sidebar-capacity-bar"><div style={{ width: usedPercent + '%' }} /></div>
        </div>
      </aside>

      <div className="main-body">
        <header className="toolbar">
          <div className="toolbar-title">{isRecycle ? '回收站' : '我的文件'}</div>
          <button className="btn btn-primary btn-upload" onClick={() => fileInput.current.click()}>上传</button>
          <input ref={fileInput} type="file" hidden onChange={handleUpload} />
          <button className="btn btn-outline" onClick={() => setError('该功能暂未接入（演示）')}>新建文件夹</button>
          <button className="btn btn-outline" onClick={() => setError('该功能暂未接入（演示）')}>添加文件</button>
          <div className="spacer" />
          <input className="search" placeholder="搜索我的文件" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
          <div className="user-box" onMouseEnter={() => setShowMenu(true)} onMouseLeave={() => setShowMenu(false)}>
            <span className="user-greet">你好，{displayName}</span>
            <div className="avatar">
              {avatar ? <img src={avatar} alt="头像" /> : displayName.slice(0, 1)}
            </div>
            {showMenu && (
              <div className="user-menu">
                <button className="user-menu-item" onClick={() => { setShowMenu(false); go('profile') }}>个人主页</button>
                <button className="user-menu-item" onClick={() => { setShowMenu(false); setShowHelp(true) }}>帮助中心</button>
                <div className="user-menu-divider" />
                <button className="user-menu-item logout" onClick={logout}>退出登录</button>
              </div>
            )}
          </div>
        </header>

        {error && <div className="toast-error">{error}</div>}

        {uploading && (
          <div className="progress-wrap">
            <div className="progress-label">上传中：{uploading.name}（{uploading.progress}%）</div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: uploading.progress + '%' }} />
            </div>
          </div>
        )}

        <div className="file-list">
          <div className="file-head">
            <span>文件名</span><span>大小</span><span>上传时间</span><span>操作</span>
          </div>
          {shown.length === 0 && (
            <div className="empty">
              <div className="empty-icon">☁️</div>
              <div>{keyword ? '没有找到匹配的文件' : (isRecycle ? '回收站为空' : '暂无文件，点击「上传」添加')}</div>
            </div>
          )}
          {shown.map((f) => (
            <div key={f.id} className="file-row">
              <span className="file-name"><span className="file-icon">{fileIcon(f.filename)}</span>{f.filename}</span>
              <span className="muted">{formatSize(f.filesize)}</span>
              <span className="muted">{f.create_time}</span>
              <span className="file-actions">
                {isRecycle ? (
                  <button className="link-btn gold" onClick={() => handleRestore(f)}>恢复</button>
                ) : (
                  <>
                    <button className="link-btn" onClick={() => handleDownload(f)}>下载</button>
                    <button className="link-btn danger" onClick={() => handleRemove(f)}>删除</button>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>

        <footer className="storage">
          共 {files.length} 个文件 · 回收站 {deleted.length} 个
        </footer>
      </div>

      {showHelp && (
        <div className="modal-overlay" onClick={() => setShowHelp(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">帮助中心</h2>
            <p className="help-text">
              树洞存储是一个文件上传 / 下载 / 管理的演示系统。<br />
              支持上传、下载、删除（进回收站）、文件分类与搜索。<br />
              登录方式：手机号 + 验证码，或用户名 + 密码。
            </p>
            <button className="btn btn-primary btn-block" onClick={() => setShowHelp(false)}>知道了</button>
          </div>
        </div>
      )}
    </div>
  )
}
