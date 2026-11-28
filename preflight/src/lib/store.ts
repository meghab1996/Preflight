import { Redis } from "@upstash/redis";
import type { Report } from "./types";
const globalStore = globalThis as typeof globalThis & {
  preflightPlatformFixJobs?: Set<string>;
  preflightStats?: { days: Map<string, { count: number; expiresAt: number }>; scansTotal: number; unlocksTotal: number; waitlist: Map<string, { url: string; createdAt: string }> };
  preflightReports?: Map<string, Report>;
  preflightReportChecks?: Map<string, { active: boolean; until: number }>;
};
const memory = (globalStore.preflightReports ??= new Map<string, Report>());
export const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN }) : null;
export async function getReport(id: string): Promise<Report | null> {
  if (!redis) return memory.get(id) ?? null;
  return await redis.get<Report>(`report:${id}`);
}
export async function saveReport(report: Report): Promise<void> {
  if (!redis && process.env.VERCEL === "1") {
    throw new Error("Report storage is unavailable. Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel.");
  }
  if (!redis) { memory.set(report.id, report); return; }
  await redis.set(`report:${report.id}`, report);
}

type ReportPatch = Partial<Omit<Report, "id" | "kit">> & {
  kit?: Partial<NonNullable<Report["kit"]>>;
};

type ReportGuard = { scannedAt?: string; paid?: boolean; hasKit?: boolean };

export async function patchReport(id: string, patch: ReportPatch, guard: ReportGuard = {}): Promise<Report | null> {
  while (true) {
    const current = await getReport(id);
    if (!current ||
      (guard.scannedAt !== undefined && guard.scannedAt !== (current.scannedAt ?? current.createdAt)) ||
      (guard.paid !== undefined && guard.paid !== current.paid) ||
      (guard.hasKit !== undefined && guard.hasKit !== Boolean(current.kit))) return null;

    const { kit, platformFixes, ...fields } = patch;
    const updated = { ...current, ...fields, revision: crypto.randomUUID() };
    if (fields.scannedAt && fields.scannedAt !== current.scannedAt) delete updated.platformFixes;
    if (platformFixes) updated.platformFixes = { ...updated.platformFixes, ...platformFixes };
    if (kit) updated.kit = { ...current.kit, ...kit } as NonNullable<Report["kit"]>;

    if (!redis) {
      if (memory.get(id) !== current) continue;
      memory.set(id, updated);
      if (!current.paid && updated.paid) stats.unlocksTotal++;
      return updated;
    }

    const saved = await redis.eval(`
      local raw = redis.call("GET", KEYS[1])
      if not raw then return 0 end
      if (cjson.decode(raw).revision or "") ~= ARGV[1] then return 0 end
      redis.call("SET", KEYS[1], ARGV[2])
      if ARGV[3] == "1" then redis.call("INCR", KEYS[2]) end
      return 1
    `, [`report:${id}`, unlocksKey], [current.revision ?? "", JSON.stringify(updated), !current.paid && updated.paid ? "1" : "0"]);
    if (saved) return updated;
  }
}

const checkState = (globalStore.preflightReportChecks ??= new Map<string, { active: boolean; until: number }>());

export function acquireRescan(id: string) {
  return acquireReportCheck("rescan", id, 30, 125);
}

export function acquireHealthCheck(id: string) {
  return acquireReportCheck("health", id, 20, 65);
}

async function acquireReportCheck(kind: string, id: string, cooldown: number, lockTtl: number): Promise<(() => Promise<void>) | null> {
  const key = `${kind}:${id}`;
  if (redis) {
    const store = redis;
    const keys = [`${kind}:active:${id}`, `${kind}:cooldown:${id}`];
    const token = crypto.randomUUID();
    const acquired = await store.eval(`
      if redis.call("EXISTS", KEYS[1], KEYS[2]) > 0 then return 0 end
      redis.call("SET", KEYS[1], ARGV[1], "EX", ARGV[2])
      redis.call("SET", KEYS[2], "1", "EX", ARGV[3])
      return 1
    `, keys, [token, lockTtl, cooldown]);
    if (!acquired) return null;
    return async () => {
      await store.eval(`
        if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) end
        return 0
      `, [keys[0]], [token]);
    };
  }

  const prior = checkState.get(key);
  if (prior && (prior.active || prior.until > Date.now())) return null;
  const state = { active: true, until: Date.now() + cooldown * 1000 };
  checkState.set(key, state);
  return async () => {
    state.active = false;
    setTimeout(() => {
      if (checkState.get(key) === state) checkState.delete(key);
    }, Math.max(0, state.until - Date.now())).unref();
  };
}

const stats = (globalStore.preflightStats ??= {
  days: new Map(),
  scansTotal: 0,
  unlocksTotal: 0,
  waitlist: new Map(),
});
const scansKey = "stats:scans:total";
const unlocksKey = "stats:unlocks:total";
const waitlistKey = "waitlist";
const dailyTtlSeconds = 48 * 60 * 60;
const parisDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

function dailyScansKey(date: Date) {
  const parts = parisDate.formatToParts(date);
  const part = (name: string) => parts.find(item => item.type === name)?.value;
  return `stats:scans:${part("year")}-${part("month")}-${part("day")}`;
}

export async function saveNewScan(report: Report) {
  const dayKey = dailyScansKey(new Date(report.createdAt));
  if (redis) {
    await redis.eval(`
      redis.call("SET", KEYS[1], ARGV[1])
      if redis.call("INCR", KEYS[2]) == 1 then redis.call("EXPIRE", KEYS[2], ARGV[2]) end
      redis.call("INCR", KEYS[3])
    `, [`report:${report.id}`, dayKey, scansKey], [JSON.stringify(report), dailyTtlSeconds]);
    return;
  }

  await saveReport(report);
  const now = Date.now();
  for (const [key, entry] of stats.days) {
    if (entry.expiresAt <= now) stats.days.delete(key);
  }
  const entry = stats.days.get(dayKey) ?? { count: 0, expiresAt: now + dailyTtlSeconds * 1000 };
  entry.count++;
  stats.days.set(dayKey, entry);
  stats.scansTotal++;
}

export async function getStats() {
  const dayKey = dailyScansKey(new Date());
  if (redis) {
    const pipeline = redis.pipeline();
    pipeline.mget(dayKey, scansKey, unlocksKey);
    pipeline.scard(waitlistKey);
    const [[scansToday, scansTotal, unlocksTotal], waitlistCount] =
      await pipeline.exec<[[number | null, number | null, number | null], number]>();
    return { scansToday: scansToday ?? 0, scansTotal: scansTotal ?? 0, unlocksTotal: unlocksTotal ?? 0, waitlistCount };
  }

  const day = stats.days.get(dayKey);
  return {
    scansToday: day && day.expiresAt > Date.now() ? day.count : 0,
    scansTotal: stats.scansTotal,
    unlocksTotal: stats.unlocksTotal,
    waitlistCount: stats.waitlist.size,
  };
}

export async function joinWaitlist(email: string, url: string): Promise<number> {
  const createdAt = new Date().toISOString();
  if (redis) {
    return redis.eval<unknown[], number>(`
      if redis.call("SADD", KEYS[1], ARGV[1]) == 1 then
        redis.call("HSET", KEYS[2], "url", ARGV[2], "createdAt", ARGV[3])
      end
      return redis.call("SCARD", KEYS[1])
    `, [waitlistKey, `waitlist:${email}`], [email, url, createdAt]);
  }
  if (process.env.VERCEL === "1") throw new Error("Persistent waitlist storage is unavailable.");
  if (!stats.waitlist.has(email)) stats.waitlist.set(email, { url, createdAt });
  return stats.waitlist.size;
}

const platformFixJobs = (globalStore.preflightPlatformFixJobs ??= new Set<string>());

export async function acquirePlatformFixJob(id: string, scannedAt: string, platform: string) {
  const key = `platform-fix-job:${id}:${scannedAt}:${platform}`;
  if (redis) {
    const store = redis;
    const token = crypto.randomUUID();
    const acquired = await store.set(key, token, { nx: true, ex: 125 });
    if (!acquired) return null;
    return async () => {
      await store.eval(`
        if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) end
        return 0
      `, [key], [token]);
    };
  }

  if (platformFixJobs.has(key)) return null;
  platformFixJobs.add(key);
  return async () => { platformFixJobs.delete(key); };
}
