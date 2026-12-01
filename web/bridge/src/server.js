// HTTP 服务：认证 API（邮箱验证码）+ 文件 API + 静态托管
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { call } from './backend.js';
import { sendCode, verify, smtpEnabled } from './mailer.js';
import { allow, isBlocked, record, clear } from './rateLimit.js';
import { list, remove, upload, download, listDeleted, restore, purge } from './files.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../../frontend/dist');
const TRUST_PROXY = String(process.env.TRUST_PROXY ?? '0') === '1';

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

function send(res, obj, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function getToken(req) {
  return String(req.headers['x-token'] || '');
}

function requireToken(req, res) {
  const token = getToken(req);
  if (!token) {
    send(res, { code: -1, msg: '未登录或登录已过期' }, 401);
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

function clientIp(req) {
  if (TRUST_PROXY) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return req.socket.remoteAddress || 'unknown';
}

function validEmail(email) {
  if (typeof email !== 'string' || email.length < 5 || email.length > 128) return false;
  const at = email.indexOf('@');
  if (at <= 0 || at !== email.lastIndexOf('@')) return false;
  const domain = email.slice(at + 1);
  return domain.length >= 3 && domain.includes('.') &&
    !domain.startsWith('.') && !domain.endsWith('.') && !/\s/.test(email);
}

function tooMany(res) {
  return send(res, { code: -1, msg: '操作过于频繁，请稍后再试' });
}

export function start({
  host = process.env.BRIDGE_HOST || '127.0.0.1',
  port = Number(process.env.BRIDGE_PORT || 8081),
  backendHost = process.env.BACKEND_HOST || '127.0.0.1',
  backendPort = Number(process.env.BACKEND_PORT || 8080),
} = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
      const t0 = Date.now();
      res.on('finish', () => {
        const ms = Date.now() - t0;
        if (ms > 100) console.log(`[slow] ${req.method} ${pathname} ${ms}ms status=${res.statusCode}`);
      });
      const backendOpts = { host: backendHost, port: backendPort };
      const ip = clientIp(req);

      // ── 发送验证码 ──────────────────────────────────────────
      if (req.method === 'POST' && pathname === '/api/send-code') {
        const { email } = await readJson(req);
        if (!validEmail(email)) return send(res, { code: -1, msg: '邮箱格式不正确' });
        if (!allow(`ip:${ip}`, 10, 60 * 1000)) return tooMany(res);
        if (!allow(`mail:${email}`, 1, 60 * 1000)) return tooMany(res);
        if (!allow(`mailh:${email}`, 5, 60 * 60 * 1000)) return tooMany(res);

        await sendCode(email);
        return send(res, {
          code: 0,
          msg: smtpEnabled() ? '验证码已发送至邮箱' : '未配置 SMTP，验证码已打印到服务端日志',
        });
      }

      // ── 注册（邮箱 + 验证码）────────────────────────────────
      if (req.method === 'POST' && pathname === '/api/register') {
        const { username, password, email, code, phone } = await readJson(req);
        if (!allow(`ip:${ip}`, 5, 60 * 1000)) return tooMany(res);
        if (!validEmail(email)) return send(res, { code: -1, msg: '邮箱格式不正确' });
        if (!verify(email, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'register', username, password, email, phone: phone || '' },
          Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '注册失败（邮箱或用户名已存在）' });
        return send(res, { code: 0, token: r.data.token, username, email });
      }

      // ── 用户名密码登录 ─────────────────────────────────────
      if (req.method === 'POST' && pathname === '/api/login') {
        const { username, password } = await readJson(req);
        if (!allow(`ip:${ip}`, 10, 60 * 1000)) return tooMany(res);
        if (isBlocked(`fail:${username}`, 5, 5 * 60 * 1000)) return tooMany(res);
        const r = await call({ cmd: 'login', username, password }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) {
          record(`fail:${username}`);
          return send(res, { code: r.code, msg: '用户名或密码错误' });
        }
        clear(`fail:${username}`);
        return send(res, {
          code: 0, token: r.data.token,
          username: r.data.username, phone: r.data.phone, email: r.data.email,
        });
      }

      // ── 邮箱验证码登录 ─────────────────────────────────────
      if (req.method === 'POST' && pathname === '/api/login-email') {
        const { email, code } = await readJson(req);
        if (!allow(`ip:${ip}`, 10, 60 * 1000)) return tooMany(res);
        if (!verify(email, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'login_email', email }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '邮箱未注册，请先注册' });
        return send(res, { code: 0, token: r.data.token, username: r.data.username, email });
      }

      // ── 手机号验证码登录（兼容旧账号）──────────────────────
      if (req.method === 'POST' && pathname === '/api/login-phone') {
        const { phone, code } = await readJson(req);
        if (!allow(`ip:${ip}`, 10, 60 * 1000)) return tooMany(res);
        if (!verify(phone, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'login_phone', phone }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '手机号未注册' });
        return send(res, {
          code: 0, token: r.data.token,
          username: r.data.username, phone, email: r.data.email,
        });
      }

      // ── 当前用户资料 ───────────────────────────────────────
      if (req.method === 'GET' && pathname === '/api/profile') {
        const token = requireToken(req, res);
        if (!token) return;
        const r = await call({ cmd: 'profile', token }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '获取资料失败' });
        return send(res, {
          code: 0, username: r.data.username,
          phone: r.data.phone, email: r.data.email,
        });
      }

      // ── 修改邮箱 ───────────────────────────────────────────
      if (req.method === 'POST' && pathname === '/api/update-email') {
        const token = requireToken(req, res);
        if (!token) return;
        const { email, code } = await readJson(req);
        if (!allow(`ip:${ip}`, 5, 60 * 1000)) return tooMany(res);
        if (!validEmail(email)) return send(res, { code: -1, msg: '邮箱格式不正确' });
        if (!verify(email, code)) return send(res, { code: -1, msg: '验证码错误或已过期' });
        const r = await call({ cmd: 'update_email', token, email }, Buffer.alloc(0), backendOpts);
        if (r.code !== 0) return send(res, { code: r.code, msg: r.msg || '邮箱已被占用或格式错误' });
        return send(res, { code: 0 });
      }

      // ── 秒传预检：前端本地算好 MD5，先问后端有没有 ──────────
      if (req.method === 'POST' && pathname === '/api/instant') {
        const token = requireToken(req, res);
        if (!token) return;
        const { filename, size, md5 } = await readJson(req);
        if (typeof filename !== 'string' || !Number.isInteger(size) || size < 0 ||
            typeof md5 !== 'string' || !/^[a-f0-9]{32}$/.test(md5)) {
          return send(res, { code: -1, msg: '参数错误' });
        }
        const start = await call(
          { cmd: 'upload_start', token, filename, filesize: size, md5 },
          Buffer.alloc(0), backendOpts);
        if (start.code !== 0) return send(res, { code: start.code, hit: false, msg: start.msg || '预检失败' });

        const offset = Number(start.data.offset || 0);
        const fileId = start.data.file_id;
        if (size > 0 && offset === size) {
          const fin = await call(
            { cmd: 'upload_finalize', token, file_id: fileId },
            Buffer.alloc(0), backendOpts);
          if (fin.code === 0) {
            console.log(`[instant] 秒传命中 file_id=${fileId} ${filename}`);
            return send(res, { code: 0, hit: true, file_id: fileId });
          }
        }
        return send(res, { code: 0, hit: false, upload_id: start.data.upload_id, file_id: fileId });
      }

      // ── 文件接口 ───────────────────────────────────────────
      if (req.method === 'GET' && pathname === '/api/files') {
        const token = requireToken(req, res);
        if (!token) return;
        return send(res, { code: 0, files: await list(token, backendOpts) });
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
        await remove(token, Number(pathname.split('/').pop()), backendOpts);
        return send(res, { code: 0 });
      }

      if (req.method === 'GET' && pathname === '/api/recycle') {
        const token = requireToken(req, res);
        if (!token) return;
        return send(res, { code: 0, files: await listDeleted(token, backendOpts) });
      }

      if (req.method === 'POST' && pathname.startsWith('/api/restore/')) {
        const token = requireToken(req, res);
        if (!token) return;
        await restore(token, Number(pathname.split('/').pop()), backendOpts);
        return send(res, { code: 0 });
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/purge/')) {
        const token = requireToken(req, res);
        if (!token) return;
        await purge(token, Number(pathname.split('/').pop()), backendOpts);
        return send(res, { code: 0 });
      }

      // ── 静态托管 ───────────────────────────────────────────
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
          return send(res, { code: -1, msg: 'not found' }, 404);
        }
      }

      send(res, { code: -1, msg: 'not found' }, 404);
    } catch (e) {
      send(res, { code: -1, msg: String((e && e.message) || e) });
    }
  });

  server.listen(port, host, () => {
    console.log(`bridge listening on ${host}:${port}`);
    if (smtpEnabled()) {
      console.log(`SMTP 已启用: ${process.env.SMTP_HOST} (user=${process.env.SMTP_USER})`);
    } else {
      console.log('SMTP 未配置：验证码将打印到本终端日志。' +
        '需要真实发信请设置 SMTP_HOST / SMTP_USER / SMTP_PASS 后再启动。');
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start();
}
