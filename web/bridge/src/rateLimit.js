// 极简滑动窗口限流（进程内）。单实例部署足够；多实例需换 Redis。
const buckets = new Map(); // key -> number[]（时间戳）

function prune(key, windowMs) {
  const now = Date.now();
  const kept = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  buckets.set(key, kept);
  return kept;
}

// 记录一次并判断是否仍在限额内；返回 true 表示允许
export function allow(key, max, windowMs) {
  const hits = prune(key, windowMs);
  if (hits.length >= max) return false;
  hits.push(Date.now());
  return true;
}

// 只做检查，不记录
export function isBlocked(key, max, windowMs) {
  return prune(key, windowMs).length >= max;
}

// 记录一次失败/尝试
export function record(key) {
  const hits = buckets.get(key) || [];
  hits.push(Date.now());
  buckets.set(key, hits);
}

export function clear(key) {
  buckets.delete(key);
}

// 定期清理空桶，防止内存增长
setInterval(() => {
  const now = Date.now();
  for (const [key, hits] of buckets) {
    const kept = hits.filter((t) => now - t < 10 * 60 * 1000);
    if (kept.length === 0) buckets.delete(key);
    else buckets.set(key, kept);
  }
}, 5 * 60 * 1000).unref();
