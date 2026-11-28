import { Redis } from "@upstash/redis";
import type { Report } from "./types";
const memory = new Map<string, Report>();
const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN }) : null;
export async function getReport(id: string): Promise<Report | null> {
  if (!redis) return memory.get(id) ?? null;
  return await redis.get<Report>(`report:${id}`);
}
export async function saveReport(report: Report): Promise<void> {
  if (!redis) { memory.set(report.id, report); return; }
  await redis.set(`report:${report.id}`, report);
}
