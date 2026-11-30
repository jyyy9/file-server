import { useState } from 'react'
import './App.css'

function Welcome({ go }) {
  return (
    <div style={{ padding: 40 }}>
      <h1>FileServer 网盘</h1>
      <p>欢迎页（Task 9 完善视觉与登录弹窗）</p>
      <button onClick={() => go('register')}>去注册</button>
      <button onClick={() => go('main')}>登录后进入主页面（临时）</button>
    </div>
  )
}

function Register({ go }) {
  return (
    <div style={{ padding: 40 }}>
      <h1>注册</h1>
      <p>注册页（Task 9 完善）</p>
      <button onClick={() => go('welcome')}>返回欢迎页</button>
    </div>
  )
}

function Main({ go }) {
  return (
    <div style={{ padding: 40 }}>
      <h1>文件主页</h1>
      <p>文件列表页（Task 10 完善）</p>
      <button onClick={() => go('welcome')}>退出</button>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState('welcome')
  const go = (p) => setPage(p)

  if (page === 'register') return <Register go={go} />
  if (page === 'main') return <Main go={go} />
  return <Welcome go={go} />
}
