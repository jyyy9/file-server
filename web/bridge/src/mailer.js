// 邮箱验证码：生成 6 位码、5 分钟有效、一次性使用。
// 配置了 SMTP 就真实发信；未配置则打印到日志（本地开发用）。
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

const codes = new Map(); // email -> { code, expires }
const TTL_MS = 5 * 60 * 1000;

const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_SECURE = String(process.env.SMTP_SECURE ?? '1') === '1';
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const SMTP_FROM = process.env.SMTP_FROM || SMTP_USER;

let transport = null;
if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
  transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export function smtpEnabled() {
  return transport !== null;
}

function prune() {
  const now = Date.now();
  for (const [key, entry] of codes) {
    if (now > entry.expires) codes.delete(key);
  }
}

export async function sendCode(email) {
  prune();
  // 使用密码学安全的随机数
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  codes.set(email, { code, expires: Date.now() + TTL_MS });

  if (!transport) {
    console.log(`[验证码][未配置SMTP] ${email} -> ${code}（5 分钟内有效）`);
    return { fallback: true };
  }

  await transport.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: '树洞存储 - 登录验证码',
    text: `你的验证码是 ${code}，5 分钟内有效。如非本人操作请忽略。`,
    html: `<p>你的验证码是 <b style="font-size:20px">${code}</b>，5 分钟内有效。</p>
           <p>如非本人操作请忽略。</p>`,
  });
  console.log(`[验证码] 已发送至 ${email}`);
  return { fallback: false };
}

export function verify(email, code) {
  prune();
  const entry = codes.get(email);
  if (!entry) return false;
  if (Date.now() > entry.expires) {
    codes.delete(email);
    return false;
  }
  if (entry.code !== code) return false;
  codes.delete(email); // 一次性
  return true;
}
