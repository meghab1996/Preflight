import { imageData } from "@/lib/inspection";
import { getReport } from "@/lib/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const mode = new URL(request.url).searchParams.get("mode");
  if (mode !== "desktop" && mode !== "mobile") return new Response("Unknown preview mode", { status: 400 });
  const { id } = await params;
  const report = await getReport(id);
  const screenshot = imageData(report?.visualInspection?.[mode]?.image?.data ?? (mode === "mobile" ? report?.screenshot : null));
  if (!screenshot) return new Response("Screenshot unavailable", { status: 404 });
  const separator = screenshot.indexOf(",");
  const type = screenshot.slice(5, screenshot.indexOf(";"));
  return new Response(new Uint8Array(Buffer.from(screenshot.slice(separator + 1), "base64")), {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
