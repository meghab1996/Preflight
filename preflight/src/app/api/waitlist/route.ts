import { getStats, joinWaitlist } from "@/lib/store";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const url = typeof body?.url === "string" ? body.url.trim() : "";

  try {
    if (body?.company) {
      return Response.json({ waitlistCount: (await getStats()).waitlistCount });
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
      return Response.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (url) {
      const parsed = URL.canParse(url) ? new URL(url) : null;
      if (url.length > 2048 || !parsed || !["http:", "https:"].includes(parsed.protocol)) {
        return Response.json({ error: "Enter a website URL starting with http:// or https://." }, { status: 400 });
      }
    }

    return Response.json({ waitlistCount: await joinWaitlist(email, url) });
  } catch {
    return Response.json({ error: "Could not join the waitlist. Please try again." }, { status: 503 });
  }
}
