import type { Report } from "@/lib/types";
import type { InspectionMode, InspectionIssue } from "@/lib/inspection-types";
import InspectionPanel from "./inspection-panel";

export default function VisualInspectionSection({ report }: { report: Report }) {
  function preview(mode: InspectionMode) {
    const capture = report.visualInspection?.[mode];
    const image = capture?.image;
    const hasImage = Boolean(image || (mode === "mobile" && report.screenshot));
    const version = encodeURIComponent(report.scannedAt ?? report.createdAt);
    const legacyIssues: InspectionIssue[] = !report.visualInspection && mode === "mobile"
      ? report.audits.filter(audit => audit.score !== null && audit.score < 1).map(audit => ({
        id: audit.id, title: audit.title, description: audit.description.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
        category: "accessibility", severity: audit.weight >= 7 ? "critical" : audit.weight > 0 ? "high" : "medium",
        elements: audit.nodes ?? [],
      }))
      : [];
    return {
      url: hasImage ? `/api/inspection/${encodeURIComponent(report.id)}?mode=${mode}&v=${version}` : null,
      width: image?.width,
      height: image?.height,
      fullPage: image?.fullPage ?? false,
      audited: Boolean(capture) || (!report.visualInspection && mode === "mobile" && report.psiAvailable),
      issues: capture?.issues ?? legacyIssues,
    };
  }

  const mobile = preview("mobile");
  const desktop = preview("desktop");
  const fixes = report.paid ? (report.kit?.fixes ?? []) : [];
  return (
    <InspectionPanel
      key={report.scannedAt ?? report.createdAt}
      siteUrl={report.site.url}
      previews={{ desktop, mobile }}
      fixes={fixes}
    />
  );
}
