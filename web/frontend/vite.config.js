import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // 前端 /api/* 转发到 Node 桥接服务
      '/api': 'http://127.0.0.1:8081',
    },
  },
})
