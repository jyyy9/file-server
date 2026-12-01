// API 客户端：封装 fetch，token 存 localStorage，自动带 x-token 头
import SparkMD5 from 'spark-md5'
const BASE = '/api';

function getToken() {
  return localStorage.getItem('token') || '';
}
export function setToken(t) {
  localStorage.setItem('token', t);
}
export function clearToken() {
  localStorage.removeItem('token');
}
export function setUserInfo(info) {
  localStorage.setItem('userInfo', JSON.stringify(info));
}
export function getUserInfo() {
  try { return JSON.parse(localStorage.getItem('userInfo') || '{}'); } catch { return {}; }
}
export function setAvatar(dataUrl) {
  localStorage.setItem('avatar', dataUrl);
}
export function getAvatar() {
  return localStorage.getItem('avatar') || '';
}
export function maskPhone(p) {
  if (!p || p.length < 7) return p || '';
  return p.slice(0, 3) + '****' + p.slice(-4);
}
export function maskEmail(e) {
  if (!e || !e.includes('@')) return e || '';
  const [name, domain] = e.split('@');
  return `${name.slice(0, 1)}***@${domain}`;
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  console.log(`[api] ${method} ${path}`);
  const headers = { ...(options.headers || {}), 'x-token': getToken() };
  const res = await fetch(BASE + path, { ...options, headers });
  if (res.status === 401) {
    console.warn('[api] 401 未登录或登录已过期，已清除 token');
    clearToken();
    const err = new Error('未登录或登录已过期');
    err.status = 401;
    throw err;
  }
  if (!res.ok) {
    console.error(`[api] ${method} ${path} -> HTTP ${res.status}`);
    const err = new Error('HTTP ' + res.status);
    err.status = res.status;
    throw err;
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    if (data.code !== 0) {
      console.warn(`[api] ${method} ${path} -> code=${data.code} msg=${data.msg || ''}`);
    }
    return data;
  }
  return res;
}

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function sendCode(email) {
  return postJson('/send-code', { email });
}
export function loginEmail(email, code) {
  return postJson('/login-email', { email, code });
}
export function loginUser(username, password) {
  return postJson('/login', { username, password });
}
export function register(email, code, username, password) {
  return postJson('/register', { email, code, username, password });
}
export async function getProfile() {
  const r = await request('/profile')
  if (r && r.code === 0) {
    const info = { username: r.username || '', phone: r.phone || '', email: r.email || '' }
    setUserInfo(info)
    return info
  }
  throw new Error((r && r.msg) || '获取用户资料失败（响应无 code 字段，可能是桥接/后端未重启）')
}

export function updateEmail(email, code) {
  return postJson('/update-email', { email, code });
}
export function updateUsername(username) {
  return postJson('/update-username', { username });
}

// 本地分块计算 MD5（用于秒传预检），返回 32 位小写十六进制
export function computeFileMD5(file, onProgress) {
  return new Promise((resolve, reject) => {
    const chunkSize = 4 * 1024 * 1024
    const chunks = Math.ceil(file.size / chunkSize)
    const spark = new SparkMD5.ArrayBuffer()
    const reader = new FileReader()
    let current = 0
    reader.onload = (e) => {
      try {
        spark.append(e.target.result)
        current += 1
        if (onProgress) onProgress(current, chunks)
        if (current < chunks) loadNext()
        else resolve(spark.end())
      } catch (err) { reject(err) }
    }
    reader.onerror = () => reject(reader.error)
    function loadNext() {
      const start = current * chunkSize
      reader.readAsArrayBuffer(file.slice(start, Math.min(start + chunkSize, file.size)))
    }
    if (chunks === 0) resolve(spark.end())
    else loadNext()
  })
}

export function instantCheck(filename, size, md5) {
  return postJson('/instant', { filename, size, md5 })
}

export async function listFiles() {
  const r = await request('/files');
  if (r.code !== 0) throw new Error(r.msg || '获取文件列表失败');
  return r.files || [];
}
export async function removeFile(id) {
  const r = await request('/files/' + id, { method: 'DELETE' });
  if (r.code !== 0) throw new Error(r.msg || '删除失败');
}
export async function listDeletedFiles() {
  const r = await request('/recycle');
  if (r.code !== 0) throw new Error(r.msg || '获取回收站失败');
  return r.files || [];
}
export async function restoreFile(id) {
  const r = await request('/restore/' + id, { method: 'POST' });
  if (r.code !== 0) throw new Error(r.msg || '恢复失败');
}
export async function purgeFile(id) {
  const r = await request('/purge/' + id, { method: 'DELETE' });
  if (r.code !== 0) throw new Error(r.msg || '永久删除失败');
}

// 上传：用 XMLHttpRequest 以便监听 upload.onprogress 显示进度
export function upload(file, onProgress) {
  console.log(`[api] POST /upload (${file.name}, ${file.size} bytes)`)
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', BASE + '/upload');
    xhr.setRequestHeader('x-token', getToken());
    xhr.setRequestHeader('x-filename', encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total);
    };
    xhr.onload = () => {
      try {
        const r = JSON.parse(xhr.responseText);
        if (xhr.status === 401) {
          console.warn('[api] 上传 401 未登录');
          clearToken();
          const err = new Error('未登录或登录已过期');
          err.status = 401;
          reject(err);
          return;
        }
        if (r.code !== 0) {
          console.error(`[api] 上传失败 code=${r.code} msg=${r.msg || ''}`);
          reject(new Error(r.msg || '上传失败'));
          return;
        }
        console.log(`[api] 上传完成 file_id=${r.file_id}`);
        resolve(r);
      } catch (e) {
        console.error('[api] 上传解析响应失败', e);
        reject(e);
      }
    };
    xhr.onerror = () => { console.error('[api] 上传网络错误'); reject(new Error('上传失败')); };
    xhr.send(file);
  });
}

// 下载：fetch 二进制后触发浏览器保存；错误响应（JSON）会抛错而非保存
export async function downloadFile(id, filename) {
  console.log(`[api] GET /download/${id} (${filename || ''})`);
  const res = await fetch(BASE + '/download/' + id, { headers: { 'x-token': getToken() } });
  if (res.status === 401) {
    console.warn('[api] 下载 401 未登录');
    clearToken();
    const err = new Error('未登录或登录已过期');
    err.status = 401;
    throw err;
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const r = await res.json();
    console.error(`[api] 下载失败 code=${r.code} msg=${r.msg || ''}`);
    throw new Error(r.msg || '下载失败');
  }
  if (!res.ok) { console.error(`[api] 下载 HTTP ${res.status}`); throw new Error('HTTP ' + res.status); }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
