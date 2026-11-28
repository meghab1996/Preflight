export const defaultBrandColor = "#4F46E5";

export const visualTypes = {
  "ph-thumbnail": { width: 240, height: 240, label: "Product Hunt thumbnail", alt: "Site initials on a solid brand background" },
  "ph-gallery-1": { width: 1270, height: 760, label: "Product Hunt gallery 1", alt: "Launch headline and site preview when available" },
  "ph-gallery-2": { width: 1270, height: 760, label: "Product Hunt gallery 2", alt: "Three product benefits" },
  "ph-gallery-3": { width: 1270, height: 760, label: "Product Hunt gallery 3", alt: "Three steps explaining how the product works" },
  "x-image": { width: 1600, height: 900, label: "X launch image", alt: "Launch headline and site preview for X" },
  "linkedin-image": { width: 1200, height: 627, label: "LinkedIn launch image", alt: "Launch headline and site preview for LinkedIn" },
} as const;

export type VisualType = keyof typeof visualTypes;
export const visualEntries = Object.entries(visualTypes) as [VisualType, (typeof visualTypes)[VisualType]][];

export type VisualCopy = {
  visualHeadline: string;
  galleryBullets: string[];
  howItWorks: string[];
};

function validLine(value: unknown, max: number): value is string {
  return typeof value === "string" && !!value.trim() && !/[\r\n]/.test(value) && value.length <= max;
}

function validLines(value: unknown, max: number): value is string[] {
  return Array.isArray(value) && value.length === 3 && value.every(line => validLine(line, max));
}

export function hasVisualCopy(value: Partial<VisualCopy> | undefined): value is VisualCopy {
  return !!value && validLine(value.visualHeadline, 40) && validLines(value.galleryBullets, 40) && validLines(value.howItWorks, 45);
}

export function getSiteName(site: { siteName?: string; title: string; url: string }) {
  return site.siteName?.trim() || site.title.split(/[|-]/, 1)[0].trim() || new URL(site.url).hostname;
}

export function visualPath(id: string, type: VisualType) {
  return `/api/visuals/${encodeURIComponent(id)}/${type}`;
}

export function visualFilename(siteName: string, suffix: string) {
  const name = siteName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 80);
  return `${name || "Preflight"}-${suffix}`;
}
