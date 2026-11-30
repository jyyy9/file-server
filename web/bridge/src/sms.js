// 模拟短信验证码：不真发短信，生成 6 位数字码打印到日志
const codes = new Map(); // phone -> { code, expires }

const TTL_MS = 5 * 60 * 1000;

export function create(phone) {
  const code = String(Math.floor(Math.random() * 1000000)).padStart(6, '0');
  codes.set(phone, { code, expires: Date.now() + TTL_MS });
  console.log(`[模拟短信] 向 ${phone} 发送验证码: ${code}（5 分钟内有效）`);
  return code;
}

export function verify(phone, code) {
  const entry = codes.get(phone);
  if (!entry) return false;
  if (Date.now() > entry.expires) {
    codes.delete(phone);
    return false;
  }
  if (entry.code !== code) return false;
  codes.delete(phone); // 一次性使用
  return true;
}
