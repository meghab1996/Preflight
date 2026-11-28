import type { InspectionCapture, InspectionElement, IssueCategory, IssueRect, IssueSeverity } from "./inspection-types";

type CaptureImage = { data?: unknown; width?: unknown; height?: unknown };
type Screenshot = { screenshot?: CaptureImage; nodes?: Record<string, Partial<IssueRect>> };
type AuditRef = { id: string; weight?: number };
type Audit = {
  title?: string; description?: string; score?: number | null; scoreDisplayMode?: string; displayValue?: string;
  details?: { items?: unknown[]; data?: unknown; width?: unknown; height?: unknown };
};

export type LighthouseResult = {
  categories: Record<string, { score?: number; auditRefs?: AuditRef[] }>;
  audits: Record<string, Audit>;
  fullPageScreenshot?: Screenshot | null;
};

export function imageData(value: unknown): string | null {
  return typeof value === "string" && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : null;
}

function readImage(image: CaptureImage | undefined, fullPage: boolean): InspectionCapture["image"] {
  if (!image || typeof image.width !== "number" || typeof image.height !== "number" ||
    !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width <= 0 || image.height <= 0) return null;
  const data = imageData(image.data);
  return data ? { data, width: image.width, height: image.height, fullPage } : null;
}

function mapRect(rect: Partial<IssueRect> | undefined, image: NonNullable<InspectionCapture["image"]>): IssueRect | undefined {
  const { left, top, width, height } = rect ?? {};
  if (left === undefined || top === undefined || width === undefined || height === undefined ||
    ![left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return;
  const x = Math.max(0, left);
  const y = Math.max(0, top);
  const right = Math.min(image.width, left + width);
  const bottom = Math.min(image.height, top + height);
  if (right > x && bottom > y) return { left: x, top: y, width: right - x, height: bottom - y };
}

function collectElements(items: unknown[], screenshot: Screenshot | null | undefined, image: InspectionCapture["image"]) {
  const elements = new Map<string, InspectionElement>();
  function visit(value: unknown) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { value.forEach(visit); return; }
    const node = value as Record<string, unknown>;
    if (node.type !== "node") { Object.values(node).forEach(visit); return; }
    const selector = typeof node.selector === "string" ? node.selector : undefined;
    const snippet = typeof node.snippet === "string" ? node.snippet : undefined;
    const explanation = typeof node.explanation === "string" ? node.explanation : undefined;
    // Lighthouse's full-page map uses the same image coordinate space as its screenshot.
    const rect = image?.fullPage && typeof node.lhId === "string" && screenshot?.nodes &&
      Object.hasOwn(screenshot.nodes, node.lhId) ? mapRect(screenshot.nodes[node.lhId], image) : undefined;
    if (rect || selector || snippet || explanation) {
      elements.set(JSON.stringify([selector, snippet, rect, explanation]), { selector, snippet, explanation, rect });
    }
  }
  visit(items);
  return [...elements.values()];
}

const categories = [
  ["accessibility", "accessibility"],
  ["seo", "seo"],
  ["performance", "performance"],
  ["best-practices", "ux"],
] as const satisfies readonly [string, IssueCategory][];

function severityFor(category: IssueCategory, score: number, weight: number): IssueSeverity {
  if (category === "accessibility" && score === 0 && weight >= 7) return "critical";
  if (score < 0.5 && weight > 0) return "high";
  if (score < 0.9) return "medium";
  return "low";
}

export function buildInspection(result: LighthouseResult): InspectionCapture {
  const fullPage = result.fullPageScreenshot;
  const image = readImage(fullPage?.screenshot, true) ?? readImage(result.audits["final-screenshot"]?.details, false);
  const issues: InspectionCapture["issues"] = [];
  for (const [key, category] of categories) {
    for (const ref of result.categories[key]?.auditRefs ?? []) {
      const audit = result.audits[ref.id];
      if (!audit || typeof audit.score !== "number" || audit.score >= 1 ||
        (audit.scoreDisplayMode && !["binary", "numeric", "metricSavings"].includes(audit.scoreDisplayMode))) continue;
      const description = audit.description ?? "";
      const guide = description.match(/\]\((https:\/\/[^\s)]+)\)/)?.[1];
      issues.push({
        id: ref.id,
        title: audit.title || ref.id,
        description: description.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`/g, ""),
        guidance: guide,
        category,
        severity: severityFor(category, audit.score, ref.weight ?? 0),
        elements: collectElements(audit.details?.items ?? [], fullPage, image),
      });
    }
  }
  return { image, issues };
}
