import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { call } from '../src/backend.js';
import { upload, download, list, remove, listDeleted, restore } from '../src/files.js';

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

test('upload/download roundtrip 10MiB 随机二进制 + list + delete', async () => {
  const username = 'bridge_file_' + Date.now();
  const phone = '137' + String(Date.now()).slice(-8);
  await call({ cmd: 'register', username, password: 'pass123', phone, email: `${username}@example.com` });
  const login = await call({ cmd: 'login', username, password: 'pass123' });
  const token = login.data.token;

  // 10 MiB 随机二进制（含非 UTF-8 字节，回归之前 RPC 二进制 bug）
  const data = crypto.randomBytes(10 * 1024 * 1024);

  const fileId = await upload(token, 'random.bin', data);
  assert.ok(fileId > 0);

  const out = await download(token, fileId);
  assert.equal(sha256(out.buffer), sha256(data), '下载内容应一致');

  const files = await list(token);
  assert.ok(files.some((f) => f.id === fileId), 'list 应包含刚上传的文件');

  await remove(token, fileId);
  await assert.rejects(() => download(token, fileId), '删除后下载应失败');
});

test('中文文件名上传后 list 保留中文', async () => {
  const username = 'bridge_cn_' + Date.now();
  const phone = '136' + String(Date.now()).slice(-8);
  await call({ cmd: 'register', username, password: 'pass123', phone, email: `${username}@example.com` });
  const login = await call({ cmd: 'login', username, password: 'pass123' });
  const token = login.data.token;

  await upload(token, '中文测试.txt', Buffer.from('hello 中文'));
  const files = await list(token);
  assert.ok(files.some((f) => f.filename === '中文测试.txt'), 'list 应保留中文文件名');
});

test('回收站：删除后可见，恢复后回列表', async () => {
  const username = 'bridge_rc_' + Date.now();
  const phone = '135' + String(Date.now()).slice(-8);
  await call({ cmd: 'register', username, password: 'pass123', phone, email: `${username}@example.com` });
  const login = await call({ cmd: 'login', username, password: 'pass123' });
  const token = login.data.token;

  const fileId = await upload(token, '回收站测试.txt', Buffer.from('recycle me'));
  await remove(token, fileId);

  const del = await listDeleted(token);
  assert.ok(del.some((f) => f.id === fileId), '回收站应包含删除的文件');

  await restore(token, fileId);
  const files = await list(token);
  assert.ok(files.some((f) => f.id === fileId), '恢复后应回到文件列表');
});
