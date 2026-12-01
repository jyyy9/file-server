// HTTP REST 服务：认证 API + 静态托管（静态托管在 Task 8 之后接入）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { call } from './backend.js';
import { create, verify } from './sms.js';
import { list, remove, upload, download, listDeleted, restore, purge } from './files.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../../frontend/dist');

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1024 * 1024) req.destroy(); });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function send(res, obj) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function getToken(req) {
  return String(req.headers['x-token'] || '');
}

function requireToken(req, res) {
  const token = getToken(req);
  if (!token) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ code: -1, msg: '未登录或登录已过期' }));
    return null;
  }
  return token;
}

function decodeFilename(header) {
  try {
    return decodeURIComponent(String(header || 'unnamed'));
  } catch {
    return 'unnamed';
  }
}

function readRaw(req, limit = 1024 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { req.destroy(); reject(new Error('body too large')); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function start({ host = '127.0.0.1', port = 8081, backendHost = '127.0.0.1', backendPort = 8080 } = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
      const backendOpts = { host: backendHost, port: backendPort };

      if (req.method === 'POST' && pathname === '/api/send-sms') {
        const { phone } = await readJson(req);
        create(phone);
        return send(res, { code: 0, msg: '验证码已发送' });
      }

      if (req.method === 'POST' && pathname === '/api/register') {
        const { username, password, phone, code } = await readJson(req);
        if (!verify(phone, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'register', username, password, phone }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '注册失败' });
        return send(res, { code: 0, token: r.data.token, username, phone });
      }

      if (req.method === 'POST' && pathname === '/api/login') {
        const { username, password } = await readJson(req);
        const r = await call({ cmd: 'login', username, password }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: '用户名或密码错误' });
        return send(res, { code: 0, token: r.data.token, username: r.data.username, phone: r.data.phone });
      }

      if (req.method === 'POST' && pathname === '/api/login-phone') {
        const { phone, code } = await readJson(req);
        if (!verify(phone, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'login_phone', phone }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '手机号未注册，请先注册' });
        return send(res, { code: 0, token: r.data.token, username: r.data.username, phone: r.data.phone });
      }

      if (req.method === 'GET' && pathname === '/api/profile') {
        const token = requireToken(req, res);
        if (!token) return;
        const r = await call({ cmd: 'profile', token }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '获取资料失败' });
        return send(res, { code: 0, username: r.data.username, phone: r.data.phone });
      }

      if (req.method === 'POST' && pathname === '/api/update-phone') {
        const token = requireToken(req, res);
        if (!token) return;
        const { phone, code } = await readJson(req);
        if (!verify(phone, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'update_phone', token, phone }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '绑定失败' });
        return send(res, { code: 0 });
      }

      if (req.method === 'POST' && pathname === '/api/update-username') {
        const token = requireToken(req, res);
        if (!token) return;
        const { username } = await readJson(req);
        const r = await call({ cmd: 'update_username', token, username }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '修改失败' });
        return send(res, { code: 0 });
      }

      if (req.method === 'GET' && pathname === '/api/files') {
        const token = requireToken(req, res);
        if (!token) return;
        const files = await list(token, backendOpts);
        return send(res, { code: 0, files });
      }

      if (req.method === 'POST' && pathname === '/api/upload') {
        const token = requireToken(req, res);
        if (!token) return;
        const filename = decodeFilename(req.headers['x-filename']);
        const body = await readRaw(req);
        const fileId = await upload(token, filename, body, backendOpts);
        return send(res, { code: 0, file_id: fileId });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/download/')) {
        const token = requireToken(req, res);
        if (!token) return;
        const fileId = Number(pathname.split('/').pop());
        const out = await download(token, fileId, backendOpts);
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(out.filename)}`,
        });
        return res.end(out.buffer);
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/files/')) {
        const token = requireToken(req, res);
        if (!token) return;
        const fileId = Number(pathname.split('/').pop());
        await remove(token, fileId, backendOpts);
        return send(res, { code: 0 });
      }

      if (req.method === 'GET' && pathname === '/api/recycle') {
        const token = requireToken(req, res);
        if (!token) return;
        const files = await listDeleted(token, backendOpts);
        return send(res, { code: 0, files });
      }

      if (req.method === 'POST' && pathname.startsWith('/api/restore/')) {
        const token = requireToken(req, res);
        if (!token) return;
        const fileId = Number(pathname.split('/').pop());
        await restore(token, fileId, backendOpts);
        return send(res, { code: 0 });
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/purge/')) {
        const token = requireToken(req, res);
        if (!token) return;
        const fileId = Number(pathname.split('/').pop());
        await purge(token, fileId, backendOpts);
        return send(res, { code: 0 });
      }

      // 静态托管前端构建产物（生产模式）
      if (req.method === 'GET' && !pathname.startsWith('/api/')) {
        let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
        try {
          if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
            filePath = path.join(DIST_DIR, 'index.html');
          }
          const content = fs.readFileSync(filePath);
          const ext = path.extname(filePath);
          const mime = {
            '.html': 'text/html; charset=utf-8',
            '.js': 'text/javascript',
            '.css': 'text/css',
            '.svg': 'image/svg+xml',
            '.png': 'image/png',
            '.ico': 'image/x-icon',
          }[ext] || 'application/octet-stream';
          res.writeHead(200, { 'Content-Type': mime });
          return res.end(content);
        } catch {
          return send(res, { code: -1, msg: 'not found' });
        }
      }

      send(res, { code: -1, msg: 'not found' });
    } catch (e) {
      send(res, { code: -1, msg: String(e && e.message || e) });
    }
  });

  server.listen(port, host, () => console.log(`bridge listening on ${host}:${port}`));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start();
}
