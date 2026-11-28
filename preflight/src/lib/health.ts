import { connect } from "node:tls";
import { getDomain } from "tldts";
import { publicHealthTarget, readPublicHealthUrl, withinHealthTimeout } from "./health-network";
import type { SiteHealth } from "./health-types";

const day = 86_400_000;
const platformDomains = {
  "vercel.app": "Vercel",
  "netlify.app": "Netlify",
  "lovable.app": "Lovable",
  "github.io": "GitHub Pages",
  "webflow.io": "Webflow",
  "myshopify.com": "Shopify",
  "wixsite.com": "Wix",
  "pages.dev": "Cloudflare Pages",
};

async function checkUptime(url: URL): Promise<Pick<SiteHealth, "uptime" | "responseTime" | "hosting">> {
  let status: number | null = null;
  let ms: number | null = null;
  let overloaded = false;
  let headers: Awaited<ReturnType<typeof readPublicHealthUrl>>["headers"] = {};
  for (let attempt = 0; attempt < 2; attempt++) {
    const start = performance.now();
    try {
      const result = await withinHealthTimeout(10_000, signal => readPublicHealthUrl(url, signal));
      status = result.status;
      ms = Math.round(performance.now() - start);
      headers = result.headers;
      overloaded ||= status === 429 || status === 503;
      if (status < 500) break;
    } catch {
      // Preserve any earlier HTTP response if the retry could not connect.
    }
  }
  return {
    uptime: { status: status !== null && status < 500 ? "Up" : "Down", httpStatus: status },
    responseTime: { status: ms === null ? "Unavailable" : ms < 1000 ? "Fast" : ms <= 3000 ? "OK" : "Slow", ms, overloaded },
    hosting: detectHosting(headers),
  };
}

function detectHosting(headers: Awaited<ReturnType<typeof readPublicHealthUrl>>["headers"]) {
  const server = String(headers.server ?? "").trim();
  if (headers["x-vercel-id"]) return "Vercel";
  if (headers["cf-ray"]) return "Cloudflare";
  if (headers["x-amz-cf-id"] || /cloudfront/i.test(String(headers.via ?? ""))) return "AWS CloudFront";
  if (server?.toLowerCase() === "amazons3") return "AWS S3";
  if (headers["x-nf-request-id"]) return "Netlify";
  if (headers["x-github-request-id"]) return "GitHub Pages";
  if (server?.toLowerCase() === "google frontend") return "Google Cloud";
  if (headers["x-served-by"] || Object.keys(headers).some(name => /^(x-)?fastly[-_]/i.test(name))) return "Fastly";
  return server?.slice(0, 120) || "Unknown";
}

async function checkCertificate(url: URL): Promise<SiteHealth["ssl"]> {
  if (url.protocol === "http:") return { status: "Skipped", message: "The report URL uses HTTP." };
  try {
    return await withinHealthTimeout(8_000, async signal => {
      const target = await publicHealthTarget(new URL(`https://${url.hostname}`), signal);
      return new Promise<SiteHealth["ssl"]>((resolve, reject) => {
        const socket = connect({ host: target.address, port: 443, servername: target.servername, rejectUnauthorized: false });
        const abort = () => socket.destroy(new Error("TLS check timed out."));
        signal.addEventListener("abort", abort, { once: true });
        socket.once("close", () => signal.removeEventListener("abort", abort));
        socket.once("error", reject);
        socket.once("secureConnect", () => {
          const cert = socket.getPeerCertificate();
          const expiry = Date.parse(cert.valid_to ?? "");
          const remaining = Number.isFinite(expiry) ? Math.ceil((expiry - Date.now()) / day) : null;
          const authorized = socket.authorized;
          const authorizationError = socket.authorizationError ? String(socket.authorizationError) : undefined;
          const sslStatus = remaining === null ? "Invalid" : expiry <= Date.now() ? "Expired"
            : !authorized ? "Invalid" : remaining <= 7 ? "Critical" : remaining <= 30 ? "Expiring soon" : "Valid";
          resolve({
            status: sslStatus,
            issuer: [cert.issuer?.O || cert.issuer?.CN].flat().filter(Boolean).join(", ") || undefined,
            validTo: remaining === null ? undefined : cert.valid_to,
            daysRemaining: remaining ?? undefined,
            authorized,
            authorizationError,
          });
          socket.destroy();
        });
      });
    });
  } catch {
    return { status: "Invalid", message: "Could not establish a TLS connection on port 443." };
  }
}

async function checkDomain(url: URL): Promise<SiteHealth["domain"]> {
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const platform = Object.entries(platformDomains).find(([suffix]) => host !== suffix && host.endsWith("." + suffix));
  if (platform) return { status: "Managed", message: `Domain managed by ${platform[1]}` };
  const domain = getDomain(host);
  if (!domain) return { status: "Unavailable", message: "No registrable domain found." };

  try {
    const response = await withinHealthTimeout(8_000, signal =>
      readPublicHealthUrl(new URL(`https://rdap.org/domain/${encodeURIComponent(domain)}`), signal, true));
    if (response.status !== 200 || !response.body) return { status: "Unavailable", name: domain, message: "Could not retrieve the registry record." };
    const record = JSON.parse(response.body) as { events?: { eventAction?: string; eventDate?: string }[] };
    const event = record.events?.find(item => item.eventAction?.toLowerCase() === "expiration");
    const expiry = Date.parse(event?.eventDate ?? "");
    if (!Number.isFinite(expiry)) return { status: "Not published", name: domain, message: "Expiry not published by this registry" };
    const daysRemaining = Math.ceil((expiry - Date.now()) / day);
    return { status: daysRemaining <= 14 ? "Critical" : daysRemaining <= 60 ? "Renew soon" : "Valid", name: domain, expiresAt: new Date(expiry).toISOString(), daysRemaining };
  } catch {
    return { status: "Unavailable", name: domain, message: "Could not retrieve the registry record." };
  }
}

export async function checkSiteHealth(input: string): Promise<SiteHealth> {
  const url = new URL(input);
  const [httpResult, ssl, domain] = await Promise.all([checkUptime(url), checkCertificate(url), checkDomain(url)]);
  return { checkedAt: new Date().toISOString(), ...httpResult, ssl, domain };
}
