import { ImageResponse } from "next/og";
import { ensureVisualCopy } from "@/lib/paid-visuals";
import { getReport } from "@/lib/store";
import {
  defaultBrandColor, getSiteName, hasVisualCopy, visualFilename, visualTypes, type VisualType,
} from "@/lib/visuals";

function foreground(color: string) {
  const channels = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > Math.sqrt(1.05 * 0.05) - 0.05 ? "#000000" : "#ffffff";
}

function fontSize(text: string, maxSize: number, width: number, lines = 1) {
  return Math.max(1, Math.min(maxSize, Math.floor(width * lines / (Math.max(text.length, 1) * 0.85))));
}

export async function GET(request: Request, context: { params: Promise<{ id: string; type: string }> }) {
  const { id, type } = await context.params;
  let report = await getReport(id);
  if (!report) return new Response("Report not found", { status: 404 });
  if (!report.paid) return new Response("Payment required", { status: 402 });
  if (!Object.hasOwn(visualTypes, type)) return new Response("Visual not found", { status: 404 });

  const visualType = type as VisualType;
  const { width, height } = visualTypes[visualType];
  const siteName = getSiteName(report.site);
  const displayName = Array.from(siteName).length > 84 ? Array.from(siteName).slice(0, 81).join("") + "…" : siteName;
  const savedColor = report.site.brandColor ?? "";
  const brand = /^#[\da-f]{6}$/i.test(savedColor) ? savedColor : defaultBrandColor;
  const color = foreground(brand);
  const background = `linear-gradient(135deg, ${brand} 0%, ${color === "#ffffff" ? "#172033" : "#f8fafc"} 100%)`;
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (new URL(request.url).searchParams.get("download") === "1") {
    headers.set("Content-Disposition", `attachment; filename="${visualFilename(siteName, visualType + ".png")}"`);
  }

  if (visualType === "ph-thumbnail") {
    const words = siteName.match(/[\p{L}\p{N}]+/gu) ?? [];
    const initials = words.slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase() || "P";
    return new ImageResponse(
      <div style={{ display: "flex", width, height, alignItems: "center", justifyContent: "center", background: brand, color, fontSize: fontSize(initials, 88, 120), fontWeight: 800 }}>
        {initials}
      </div>,
      { width, height, headers },
    );
  }

  if (!hasVisualCopy(report.kit)) {
    try {
      report = await ensureVisualCopy(report);
    } catch {
      return new Response("Launch visual copy is temporarily unavailable", { status: 503 });
    }
  }
  const kit = report.kit;
  if (!hasVisualCopy(kit)) return new Response("Launch visual copy is unavailable", { status: 409 });

  if (visualType === "ph-gallery-2" || visualType === "ph-gallery-3") {
    const features = visualType === "ph-gallery-2";
    const title = features ? `Why ${displayName}` : "How it works";
    const lines = features ? kit.galleryBullets : kit.howItWorks;
    return new ImageResponse(
      (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width, height, padding: 60, background, color }}>
          <div style={{ fontSize: fontSize(title, 80, width - 120), fontWeight: 800, marginBottom: 38 }}>{title}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {lines.map((line, index) => (
              <div key={index} style={{ display: "flex", alignItems: "center", gap: 24, padding: "20px 28px", border: `1px solid ${color}55`, borderRadius: 20 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 800, width: 58, height: 58, backgroundColor: color, color: brand, borderRadius: 29, flexShrink: 0 }}>
                  {features ? <div style={{ width: 14, height: 25, borderRight: `4px solid ${brand}`, borderBottom: `4px solid ${brand}`, transform: "rotate(45deg)", marginTop: -5 }} /> : index + 1}
                </div>
                <div style={{ fontSize: fontSize(line, 44, width - 260), fontWeight: 650 }}>{line}</div>
              </div>
            ))}
          </div>
        </div>
      ),
      { width, height, headers },
    );
  }

  const screenshot = report.screenshot;
  const phoneHeight = height - 120;
  const phoneWidth = Math.round(phoneHeight * 0.49);
  const textWidth = width - 120 - (screenshot ? phoneWidth + 64 : 0);

  return new ImageResponse(
    (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 64, width, height, padding: 60, background, color }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: textWidth, gap: 24 }}>
          <div style={{ fontSize: fontSize(displayName, 48, textWidth), fontWeight: 700 }}>{displayName}</div>
          <div style={{ fontSize: fontSize(kit.visualHeadline, 104, textWidth, 2), lineHeight: 1.08, fontWeight: 800 }}>{kit.visualHeadline}</div>
        </div>
        {screenshot && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, width: phoneWidth, height: phoneHeight, backgroundColor: "#0f172a", padding: 12, borderRadius: 42, border: "2px solid #64748b" }}>
            <img src={screenshot} alt="" width={phoneWidth - 28} height={phoneHeight - 28} style={{ objectFit: "cover", borderRadius: 30 }} />
          </div>
        )}
      </div>
    ),
    { width, height, headers },
  );
}
