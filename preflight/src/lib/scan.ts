import { safeUrl } from "./security";
import { readSite } from "./site";
import { runPsi } from "./psi";

export async function scanSite(input: unknown) {
  const url = await safeUrl(input);
  const [site,psiResult,desktopResult]=await Promise.allSettled([readSite(url),runPsi(url),runPsi(url,"desktop")]);
  if(site.status==="rejected")throw site.reason;
  const psi=psiResult.status==="fulfilled"?psiResult.value:null;
  const { detectedPlatform, ...s } = site.value;const social=[s.ogTitle,s.ogDescription,s.ogImage,s.twitterCard].filter(Boolean).length*25;
  const scores={accessibility:psi?.accessibility??null,seo:psi?.seo??null,performance:psi?.performance??null,bestPractices:psi?.bestPractices??null,social,overall:psi?Math.round((psi.accessibility??0)*.4+(psi.seo??0)*.2+(psi.performance??0)*.2+social*.2):null};
  const visualInspection = { mobile: psi?.inspection ?? null, desktop: desktopResult.status === "fulfilled" ? desktopResult.value.inspection : null };
  return { site: s, detectedPlatform, visualInspection, labMetrics: psi?.labMetrics ?? {}, coreVitals: psi?.coreVitals ?? {}, screenshot: psi?.screenshot ?? null, scores, audits: psi?.audits ?? [], psiAvailable: !!psi, psiMessage: psi ? undefined : "PageSpeed Insights was unavailable. Your site content and social preview were still checked." };
}
