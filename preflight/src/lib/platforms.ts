export const platformNames = {
  custom: "Custom code",
  wordpress: "WordPress",
  shopify: "Shopify",
  webflow: "Webflow",
  wix: "Wix",
  squarespace: "Squarespace",
  framer: "Framer",
} as const;

export type Platform = keyof typeof platformNames;
export type EditorPlatform = Exclude<Platform, "custom">;
export type PlatformFix = { auditId: string; steps: string[]; needsCode: boolean };
export type PlatformFixes = Partial<Record<EditorPlatform, PlatformFix[]>>;

export function isEditorPlatform(value: unknown): value is EditorPlatform {
  return typeof value === "string" && value !== "custom" && Object.hasOwn(platformNames, value);
}

export function formatPlatformChecklist(platform: EditorPlatform, fixes: PlatformFix[], titles: Record<string, string>) {
  const issues = fixes.map(({ auditId, steps, needsCode }) => [
    `### ${titles[auditId] ?? auditId}`,
    needsCode ? "Needs a theme/code edit" : "No code needed",
    ...steps.map(step => `- [ ] ${step}`),
  ].join("\n"));
  return [`## How to fix in ${platformNames[platform]}`, ...issues].join("\n\n");
}
