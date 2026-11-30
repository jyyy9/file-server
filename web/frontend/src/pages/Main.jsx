import { useState, useEffect, useRef } from 'react'
import { listFiles, upload, downloadFile, removeFile, clearToken } from '../api.js'

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

const NAV = ['首页', '团队空间', '收发', '同步', '消息', '工具', '回收站']

export default function Main({ go }) {
  const [files, setFiles] = useState([])
  const [uploading, setUploading] = useState(null)
  const [error, setError] = useState('')
  const fileInput = useRef(null)

  const handleError = (e) => {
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
  useEffect(() => { refresh() }, [])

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
    try { await removeFile(f.id); refresh() } catch (e) { handleError(e) }
  }
  const logout = () => { clearToken(); go('welcome') }

  return (
    <div className="main">
      <aside className="sidebar">
        <div className="logo">FileServer</div>
        <nav>
          {NAV.map((n) => (
            <div key={n} className={'nav-item' + (n === '首页' ? ' active' : '')}>{n}</div>
          ))}
        </nav>
      </aside>

      <div className="main-body">
        <header className="toolbar">
          <button className="btn btn-primary btn-upload" onClick={() => fileInput.current.click()}>上传</button>
          <input ref={fileInput} type="file" hidden onChange={handleUpload} />
          <div className="spacer" />
          <button className="btn btn-ghost" onClick={logout}>退出登录</button>
        </header>

        {error && <div className="error">{error}</div>}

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
          {files.length === 0 && <div className="empty">暂无文件，点击「上传」添加</div>}
          {files.map((f) => (
            <div key={f.id} className="file-row">
              <span className="file-name">{f.filename}</span>
              <span>{formatSize(f.filesize)}</span>
              <span>{f.create_time}</span>
              <span className="file-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => handleDownload(f)}>下载</button>
                <button className="btn btn-ghost btn-sm" onClick={() => handleRemove(f)}>删除</button>
              </span>
            </div>
          ))}
        </div>

        <footer className="storage">存储：共 {files.length} 个文件</footer>
      </div>
    </div>
  )
}
