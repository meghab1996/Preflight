import dns from "node:dns/promises";
import net from "node:net";
function blocked(ip: string) {
  if (net.isIPv4(ip)) {
    const [a,b] = ip.split(".").map(Number);
    return a===0 || a===10 || a===127 || a>=224 || (a===169&&b===254) ||
      (a===172&&b>=16&&b<=31) || (a===192&&b===168) || (a===100&&b>=64&&b<=127);
  }
  if (net.isIPv6(ip)) {
    const x=ip.toLowerCase();
    return x==="::1" || x==="::" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe80:") || x.startsWith("::ffff:127.");
  }
  return true;
}
export async function resolvePublicUrl(input: unknown) {
  if (typeof input !== "string" || input.length > 2048) throw new Error("Enter a valid website URL.");
  let u: URL;
  try { u = new URL(input.includes("://") ? input : `https://${input}`); } catch { throw new Error("Enter a valid website URL."); }
  if (!["http:","https:"].includes(u.protocol) || u.username || u.password) throw new Error("Only public HTTP or HTTPS URLs are allowed.");
  const host=u.hostname.toLowerCase().replace(/^\[|\]$/g,"");
  if (host==="localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("That host is not publicly accessible.");
  const literalFamily = net.isIP(host);
  const records = literalFamily
    ? [{ address: host, family: literalFamily }]
    : await dns.lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!records.length || records.some(record => blocked(record.address))) {
    throw new Error("That host is not publicly accessible.");
  }
  u.hash = "";
  return { url: u, host, records };
}

export async function safeUrl(input: unknown): Promise<string> {
  return (await resolvePublicUrl(input)).url.toString();
}
