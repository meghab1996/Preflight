import { writeVisualCopy } from "./ai";
import { patchReport } from "./store";
import type { Report } from "./types";
import { hasVisualCopy } from "./visuals";

export async function ensureVisualCopy(report: Report) {
  if (!report.paid || !report.kit || hasVisualCopy(report.kit)) return report;

  const copy = await writeVisualCopy(report);
  const updated = await patchReport(report.id, { kit: copy }, {
    paid: true,
    hasKit: true,
    scannedAt: report.scannedAt ?? report.createdAt,
  });
  return updated ?? report;
}
