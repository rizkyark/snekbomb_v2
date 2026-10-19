const hits = new Map<string, { count: number; expires: number }>();
export function rateLimit(key: string, limit = 8, windowMs = 60_000) {
  const now = Date.now();
  const current = hits.get(key);
  if (!current || current.expires <= now) { hits.set(key, { count: 1, expires: now + windowMs }); return true; }
  current.count += 1;
  return current.count <= limit;
}
