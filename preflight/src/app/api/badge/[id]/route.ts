import { getReport } from "@/lib/store";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await getReport(id);
  const score = report?.scores.overall;
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) {
    return new Response("Score unavailable", { status: 404 });
  }

  const color = score >= 90 ? "#166534" : score >= 70 ? "#92400e" : "#991b1b";
  const label = `Launch ready ✓ ${score}/100`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="242" height="32" viewBox="0 0 242 32" role="img" aria-labelledby="badge-title">
    <title id="badge-title">Preflight — ${label}</title>
    <rect width="242" height="32" rx="5" fill="${color}"/>
    <path d="M5 0h70v32H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5Z" fill="#1e293b"/>
    <g fill="#fff" font-family="Arial, sans-serif" font-size="13" font-weight="600" text-anchor="middle">
      <text x="37.5" y="21">Preflight</text>
      <text x="158.5" y="21">${label}</text>
    </g>
  </svg>`;

  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=300" },
  });
}
