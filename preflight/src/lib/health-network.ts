import * as http from "node:http";
import * as https from "node:https";
import { BlockList, isIP } from "node:net";
import { resolvePublicUrl } from "./security";

const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
const special = new BlockList();
special.addSubnet("169.254.0.0", 16);
special.addSubnet("192.0.0.0", 24);
special.addSubnet("192.0.2.0", 24);
special.addSubnet("198.18.0.0", 15);
special.addSubnet("198.51.100.0", 24);
special.addSubnet("203.0.113.0", 24);
special.addSubnet("2001::", 23, "ipv6");
special.addSubnet("2001:db8::", 32, "ipv6");
special.addSubnet("2002::", 16, "ipv6");
special.addSubnet("3fff::", 20, "ipv6");

export async function publicHealthTarget(input: URL, signal: AbortSignal) {
  if (input.port) throw new Error("Health checks use standard web ports.");
  const { url, host, records } = await resolvePublicUrl(input.href);
  signal.throwIfAborted();
  if (records.some(({ address, family }) => family === 6
    ? !globalV6.check(address, "ipv6") || special.check(address, "ipv6")
    : special.check(address))) {
    throw new Error("The host is not publicly accessible.");
  }
  // Connect to the validated address while preserving the HTTP Host and TLS hostname.
  const address = records.find(record => record.family === 4)?.address ?? records[0].address;
  return { url, host, address, servername: isIP(host) ? undefined : host };
}

export async function withinHealthTimeout<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("Health check timed out."));
        }, ms);
      }),
      work(controller.signal),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const redirects = new Set([301, 302, 303, 307, 308]);
type HealthResponse = { url: string; status: number; headers: http.IncomingHttpHeaders; body?: string };

export async function readPublicHealthUrl(initial: URL, signal: AbortSignal, readBody = false, options?: { accept?: string; userAgent?: string; maxBytes?: number; truncateBody?: boolean; beforeRequest?: (url: URL, signal: AbortSignal) => Promise<void> }): Promise<HealthResponse> {
  let current = initial;
  for (let hop = 0; hop <= 10; hop++) {
    const { url, address, servername } = await publicHealthTarget(current, signal);
    await options?.beforeRequest?.(url, signal);
    const request = url.protocol === "https:" ? https.request : http.request;
    const response = await new Promise<HealthResponse>((resolve, reject) => {
      const req = request({
        hostname: address,
        servername,
        port: url.protocol === "https:" ? 443 : 80,
        path: url.pathname + url.search,
        method: "GET",
        headers: { Host: url.host, "User-Agent": options?.userAgent ?? "PreflightHealth/1.0", Accept: options?.accept ?? (readBody ? "application/rdap+json, application/json" : "*/*") },
        signal,
        agent: false,
      }, res => {
        const status = res.statusCode ?? 0;
        const result = { url: url.href, status, headers: res.headers };
        res.on("error", reject);
        if (!readBody || redirects.has(status) || status >= 400) {
          resolve(result);
          res.destroy();
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          const limit = options?.maxBytes ?? 1024 * 1024;
          if (size > limit) {
            if (options?.truncateBody) {
              chunks.push(chunk.subarray(0, chunk.length - (size - limit)));
              resolve({ ...result, body: Buffer.concat(chunks).toString("utf8") });
              res.destroy();
            } else {
              res.destroy(new Error("Response is too large."));
            }
          }
          else chunks.push(chunk);
        });
        res.on("end", () => resolve({ ...result, body: Buffer.concat(chunks).toString("utf8") }));
      });
      req.on("error", reject);
      req.end();
    });
    const location = response.headers.location;
    if (!redirects.has(response.status) || !location) return response;
    current = new URL(location, url);
  }
  throw new Error("Too many redirects.");
}
