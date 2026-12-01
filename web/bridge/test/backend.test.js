import test from 'node:test';
import assert from 'node:assert/strict';
import { call } from '../src/backend.js';
import { create, verify } from '../src/sms.js';

test('sms create 返回 6 位数字，verify 正确/错误', () => {
  const code = create('13800000001');
  assert.match(code, /^\d{6}$/);
  assert.equal(verify('13800000001', code), true);       // 正确验证码
  assert.equal(verify('13800000001', '000000'), false);  // 错误验证码
  assert.equal(verify('19999999999', '000000'), false);  // 不存在的手机号
});

test('backend register + login_phone（需后端运行）', async () => {
  const username = 'bridge_phone_' + Date.now();
  const phone = '139' + String(Date.now()).slice(-8);
  const reg = await call({ cmd: 'register', username, password: 'pass123', phone, email: `${username}@example.com` });
  assert.ok(reg.code === 0 || reg.code === -1, 'register 应成功或已存在');

  const r = await call({ cmd: 'login_phone', phone });
  assert.equal(r.code, 0, 'login_phone 应返回 code=0');
  assert.ok(r.data && r.data.token, '应返回 token');
});
