export default function Main({ go }) {
  return (
    <div className="register-page">
      <div className="register-card">
        <h2 className="register-title">文件主页</h2>
        <p style={{ color: '#9fb3d1' }}>Task 10 完善：文件列表 / 上传（带进度）/ 下载 / 删除</p>
        <button className="btn btn-primary btn-block" onClick={() => go('welcome')}>退出</button>
      </div>
    </div>
  )
}
