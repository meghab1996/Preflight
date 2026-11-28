import { formatPlatformChecklist, isEditorPlatform } from "./platforms";
import type { Report } from "./types";

export function formatLaunchKit(r: Report, k: NonNullable<Report["kit"]>) {
  const firstComment = k.productHuntFirstComment
    ? `\n\n## Product Hunt first comment\n${k.productHuntFirstComment}`
    : "";
  const titles = Object.fromEntries(k.fixes.map(fix => [fix.id, fix.problem]));
  const platformSections = Object.entries(r.platformFixes ?? {}).flatMap(([platform, fixes]) =>
    isEditorPlatform(platform) && fixes.length ? [formatPlatformChecklist(platform, fixes, titles)] : [],
  );
  const platformMarkdown = platformSections.length ? "\n" + platformSections.join("\n\n") + "\n" : "";
  return `# ${r.site.title||r.site.url} — Preflight launch kit\n\n## LinkedIn\n${k.linkedin}\n\n## X thread\n${k.xThread.map((x,i)=>`${i+1}. ${x}`).join("\n\n")}\n\n## Product Hunt tagline\n${k.tagline}\n\n## Product Hunt description\n${k.description}${firstComment}\n\n## Alternative hooks\n${k.hooks.map(x=>`- ${x}`).join("\n")}\n\n## Accessibility fixes\n${k.fixes.map(f=>`### ${f.problem}\n\nAffects: ${f.affects}\n\n\`\`\`html\n${f.snippet}\n\`\`\`\n\n${f.fix}`).join("\n\n")}\n${platformMarkdown}`;
}
