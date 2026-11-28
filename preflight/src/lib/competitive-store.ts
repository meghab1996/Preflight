import { createHash } from "node:crypto";
import { redis } from "./store";

const cache = (globalThis as typeof globalThis & { preflightCompetitiveCache?: Map<string, { value: unknown; until: number }> });
const memory = (cache.preflightCompetitiveCache ??= new Map());
const prefix = "competitive:v1:";

export function competitiveKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function readCompetitive<T>(key: string): Promise<T | null> {
  if (redis) return redis.get<T>(prefix + key);
  const hit = memory.get(key);
  return hit && hit.until > Date.now() ? hit.value as T : null;
}

export async function writeCompetitive(key: string, value: unknown, seconds: number) {
  if (redis) { await redis.set(prefix + key, value, { ex: seconds }); return; }
  for (const [key, hit] of memory) if (hit.until <= Date.now()) memory.delete(key);
  memory.set(key, { value, until: Date.now() + seconds * 1000 });
}

export async function competitiveRateLimit(request: Request) {
  const ip = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for") || "unknown" : "local";
  const key = "rate:" + competitiveKey(ip);
  if (redis) {
    const hits = await redis.eval<unknown[], number>(`
      local count = redis.call("INCR", KEYS[1])
      if count == 1 then redis.call("EXPIRE", KEYS[1], 600) end
      return count
    `, [prefix + key], []);
    return hits <= 8;
  }
  const now = Date.now();
  const current = memory.get(key);
  if (current && current.until > now) {
    current.value = Number(current.value) + 1;
    return Number(current.value) <= 8;
  }
  memory.set(key, { value: 1, until: now + 600_000 });
  return true;
}

export async function lockCompetitive(id: string) {
  const key = "lock:" + id;
  if (!redis) {
    const current = memory.get(key);
    if (current && current.until > Date.now()) return null;
    const lock = { value: true, until: Date.now() + 125_000 };
    memory.set(key, lock);
    return async () => { if (memory.get(key) === lock) memory.delete(key); };
  }
  const store = redis;
  const token = crypto.randomUUID();
  if (!await store.set(prefix + key, token, { nx: true, ex: 125 })) return null;
  return async () => {
    await store.eval(`
      if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) end
      return 0
    `, [prefix + key], [token]);
  };
}
