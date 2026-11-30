// API 客户端：封装 fetch，token 存 localStorage，自动带 x-token 头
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

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}), 'x-token': getToken() };
  const res = await fetch(BASE + path, { ...options, headers });
  if (res.ok) {
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) return res.json();
    return res;
  }
  throw new Error('HTTP ' + res.status);
}

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function sendSms(phone) {
  return postJson('/send-sms', { phone });
}
export function loginPhone(phone, code) {
  return postJson('/login-phone', { phone, code });
}
export function loginUser(username, password) {
  return postJson('/login', { username, password });
}
export function register(phone, username, password) {
  return postJson('/register', { phone, username, password });
}

export async function listFiles() {
  const r = await request('/files');
  return r.files || [];
}
export function removeFile(id) {
  return request('/files/' + id, { method: 'DELETE' });
}

// 上传：用 XMLHttpRequest 以便监听 upload.onprogress 显示进度
export function upload(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', BASE + '/upload');
    xhr.setRequestHeader('x-token', getToken());
    xhr.setRequestHeader('x-filename', file.name);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total);
    };
    xhr.onload = () => {
      try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(e); }
    };
    xhr.onerror = () => reject(new Error('upload error'));
    xhr.send(file);
  });
}

// 下载：fetch 二进制后触发浏览器保存
export async function downloadFile(id, filename) {
  const res = await fetch(BASE + '/download/' + id, { headers: { 'x-token': getToken() } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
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
