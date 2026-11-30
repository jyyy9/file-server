// HTTP REST 服务：认证 API + 静态托管（静态托管在 Task 8 之后接入）
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { call } from './backend.js';
import { create, verify } from './sms.js';
import { list, remove, upload, download } from './files.js';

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
        const { username, password, phone } = await readJson(req);
        const r = await call({ cmd: 'register', username, password, phone }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: '注册失败' });
        return send(res, { code: 0, token: r.data.token });
      }

      if (req.method === 'POST' && pathname === '/api/login') {
        const { username, password } = await readJson(req);
        const r = await call({ cmd: 'login', username, password }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: '登录失败' });
        return send(res, { code: 0, token: r.data.token });
      }

      if (req.method === 'POST' && pathname === '/api/login-phone') {
        const { phone, code } = await readJson(req);
        if (!verify(phone, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'login_phone', phone }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: '手机号未注册' });
        return send(res, { code: 0, token: r.data.token });
      }

      if (req.method === 'GET' && pathname === '/api/files') {
        const files = await list(getToken(req), backendOpts);
        return send(res, { code: 0, files });
      }

      if (req.method === 'POST' && pathname === '/api/upload') {
        const filename = String(req.headers['x-filename'] || 'unnamed');
        const body = await readRaw(req);
        const fileId = await upload(getToken(req), filename, body, backendOpts);
        return send(res, { code: 0, file_id: fileId });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/download/')) {
        const fileId = Number(pathname.split('/').pop());
        const out = await download(getToken(req), fileId, backendOpts);
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(out.filename)}"`,
        });
        return res.end(out.buffer);
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/files/')) {
        const fileId = Number(pathname.split('/').pop());
        await remove(getToken(req), fileId, backendOpts);
        return send(res, { code: 0 });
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
