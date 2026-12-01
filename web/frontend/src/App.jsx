import { useState } from 'react'
import Welcome from './pages/Welcome.jsx'
import Register from './pages/Register.jsx'
import Main from './pages/Main.jsx'
import Profile from './pages/Profile.jsx'
import './App.css'

export default function App() {
  const [page, setPage] = useState('welcome')
  const go = (p) => setPage(p)

  if (page === 'register') return <Register onSuccess={() => go('main')} go={go} />
  if (page === 'profile') return <Profile go={go} />
  if (page === 'main') return <Main go={go} />
  return <Welcome onLogin={() => go('main')} go={go} />
}
