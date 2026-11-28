import { ImageResponse } from "next/og";

export const alt = "Preflight — Launch day? Check your site first.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        padding: 80,
        background: "#172f28",
        color: "#f5f6ee",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, color: "#cde995", fontSize: 38 }}>
          <span>↗</span>
          <span>Preflight —</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 35, fontSize: 84, fontWeight: 700, lineHeight: 1.08 }}>
          <span>Launch day?</span>
          <span>Check your site first.</span>
        </div>
      </div>
    ),
    size,
  );
}
