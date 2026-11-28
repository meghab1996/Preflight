import { imageData } from "@/lib/inspection";
import { readCompetitive } from "@/lib/competitive-store";
import type { CompetitiveRun } from "@/lib/competitive-types";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; site: string }> }) {
  const { id, site } = await params;
  if (!/^[\w-]{12}$/.test(id) || !/^[0-5]$/.test(site)) return new Response("Screenshot unavailable", { status: 404 });
  const run = await readCompetitive<CompetitiveRun>("run:" + id);
  const image = imageData(run?.result?.sites[Number(site)]?.screenshot);
  if (!image) return new Response("Screenshot unavailable", { status: 404 });
  const type = image.slice(5, image.indexOf(";"));
  return new Response(new Uint8Array(Buffer.from(image.split(",", 2)[1], "base64")), {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
