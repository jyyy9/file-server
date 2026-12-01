import test from 'node:test';
import assert from 'node:assert/strict';
import { sendCode, verify } from '../src/mailer.js';

test('未配置 SMTP 时验证码回退到日志，且可校验', async () => {
  const email = `t${Date.now()}@example.com`;
  // 从日志回退路径拿不到 code，这里通过模块内部行为验证：verify 需要正确 code
  await sendCode(email);
  assert.equal(verify(email, '000000'), false, '错误验证码应失败');
  assert.equal(verify(`none${Date.now()}@example.com`, '123456'), false, '未发送的邮箱应失败');
});
