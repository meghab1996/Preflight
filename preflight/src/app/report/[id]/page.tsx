import type { Metadata } from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import type { AuditItem, Report } from "@/lib/types";
import {getReport, patchReport} from "@/lib/store";
import {writeProductHuntFirstComment} from "@/lib/ai";
import {formatLaunchKit} from "@/lib/launch-kit";
import {syncPayment} from "@/lib/payments";
import CopyButton from "./ui";
import ClientUnlock from "./unlock";
import PlatformFixPanel from "./platform-fixes";
import { platformNames } from "@/lib/platforms";
import RescanButton from "./rescan";
import SiteHealthSection from "./site-health";
import VisualInspectionSection from "./visual-inspection";
import { PostShareActions, XShareLink } from "./share";
import LaunchVisuals from "./launch-visuals";
import { ensureVisualCopy } from "@/lib/paid-visuals";
import { getSiteName, hasVisualCopy } from "@/lib/visuals";
import ProductDescription from "./description";
export const dynamic="force-dynamic";
type ReportPageProps = { params: Promise<{ id: string }> };

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const baseUrl = process.env.BASE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

export async function generateMetadata({ params }: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getReport(id);
  if (!report) return { title: "Report not found" };

  const score = report.scores.overall;
  const title = `${report.site.title || report.site.url} — Launch readiness ${score === null ? "pending" : `${score}/100`}`;
  const description = "See the website’s launch readiness report from Preflight.";
  const image = new URL(`/api/og/${encodeURIComponent(id)}`, baseUrl).href;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image, alt: title }] },
  };
}

export default async function ReportPage({params}:ReportPageProps){
 const {id}=await params;let report=await getReport(id);if(!report)notFound();
 let paymentError="";
 if(report.paymentId&&(!report.paid||!report.kit)){try{report=await syncPayment(id)||report;}catch(e:any){paymentError=e.message;}}
 let firstCommentError = false;
 if (report.paid && report.kit && !report.kit.productHuntFirstComment) {
   try {
     const comment = await writeProductHuntFirstComment(report);
     report = await patchReport(id, { kit: { productHuntFirstComment: comment } }, { paid: true, hasKit: true }) ?? report;
   } catch {
     firstCommentError = true;
   }
 }
 if (report.paid && report.kit && !hasVisualCopy(report.kit)) {
   try {
     report = await ensureVisualCopy(report);
   } catch {
     // Keep the rest of the paid kit usable when visual copy generation fails.
   }
 }
 const s=report.scores;const score=s.overall;const audits=report.audits.filter(a=>a.score!==null&&a.score<1);
 const sampleScores = { accessibility: 88, seo: 92, performance: 76 };
 const locked=!report.paid;
 const detectedPlatform = report.detectedPlatform ?? "custom";
 const scannedAt = report.scannedAt ?? report.createdAt;
 return <div className="app-screen"><main className="mx-auto max-w-5xl px-5 py-10"><Link href="/" className="text-cyan-300">← Preflight</Link>
 <header className="mt-8 flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm uppercase tracking-widest text-cyan-300">Your preflight report</p><h1 className="mt-2 text-4xl font-black">{report.site.title||report.site.url}</h1><p className="mt-2 break-all text-slate-400">{report.site.url}</p>{detectedPlatform !== "custom" && <p className="mt-3 inline-block rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">Built with {platformNames[detectedPlatform]}</p>}</div><div className="flex flex-wrap items-start gap-3"><RescanButton id={id}/><Link href={`/competitive?reportId=${id}`} className="rounded-xl border border-slate-600 px-4 py-2 font-semibold hover:bg-slate-800">Compare competitors</Link></div></header>
 {!report.psiAvailable&&<p className="mt-6 rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-amber-100">{report.psiMessage} The sample scores below illustrate the report format.</p>}
 <section className="mt-8 rounded-3xl border border-slate-700 bg-slate-900 p-6">
   <p className="text-sm text-slate-400">Launch readiness score</p>
   <div className="mt-2 flex items-end gap-2"><strong className="text-6xl">{score ?? "—"}</strong><span className="pb-2 text-slate-400">/100</span></div>
   <ScoreChange previous={report.previousScores?.overall} current={score} showScores/>
   {score !== null && <ReportBadge id={id} score={score}/>}
   <div className="mt-6 grid grid-cols-2 gap-5 md:grid-cols-4">
     {([["Accessibility", "accessibility"], ["SEO", "seo"], ["Performance", "performance"], ["Social preview", "social"]] as const).map(([label, key]) => (
       <div key={key} className="flex flex-col items-center rounded-xl bg-slate-800 p-4">
         <div role="img" aria-label={`${label}: ${s[key] === null ? "not available" : `${s[key]} out of 100`}`} className="flex h-24 w-24 items-center justify-center rounded-full border-[9px] border-cyan-300/80">
           <span className="text-2xl font-black">{s[key] ?? "—"}</span>
         </div>
         <p className="mt-3 text-center text-xs text-slate-300">{label}</p>
         {!report.psiAvailable && key !== "social" && s[key] === null
           ? <p className="mt-1 text-xs text-amber-200">Sample score {sampleScores[key]}/100</p>
           : <ScoreChange previous={report.previousScores?.[key]} current={s[key]}/>}
       </div>
     ))}
   </div>
 </section>
 <section className="mt-8"><h2 className="text-2xl font-bold">Top 5 accessibility issues</h2>{audits.length===0?<p className="mt-4 text-slate-300">No failed accessibility audits were returned.</p>:<div className="mt-4 space-y-3">{audits.slice(0,5).map(a=><article key={a.id} className="rounded-xl border border-slate-700 p-4"><h3 className="font-bold">{a.title}</h3><p className="mt-2 text-sm text-slate-300">{a.description}</p><p className="mt-2 text-xs text-slate-400">{a.elements} affected element(s)</p></article>)}</div>}</section>
 <section className="mt-8"><h2 className="text-2xl font-bold">Social preview check</h2><div className="mt-4 max-w-xl overflow-hidden rounded-xl border border-slate-700 bg-white text-slate-900">{report.site.ogImage?<img src={report.site.ogImage} alt="Open Graph preview image" className="h-52 w-full object-cover"/>:<div className="flex h-36 items-center justify-center bg-slate-200 text-slate-600">Missing og:image</div>}<div className="p-4"><p className="text-xs uppercase text-slate-500">{new URL(report.site.url).hostname}</p><h3 className="mt-1 font-bold">{report.site.ogTitle||"Missing og:title"}</h3><p className="mt-1 text-sm text-slate-600">{report.site.ogDescription||"Missing og:description"}</p></div></div><ul className="mt-3 space-y-1 text-sm">{[["og:title",report.site.ogTitle],["og:description",report.site.ogDescription],["og:image",report.site.ogImage],["twitter:card",report.site.twitterCard]].map(([k,v])=><li key={String(k)}>{v?"✓":"✕"} {k} {v?"found":"missing"}</li>)}</ul></section>
 <VisualInspectionSection report={report}/>
 <SiteHealthSection id={id} initialHealth={report.health} paid={report.paid}/>
 {report.site.text.length<200&&<ProductDescription id={id}/>}
 <section className="mt-8 rounded-2xl border border-slate-700 p-5"><div className="flex items-center justify-between gap-4"><h2 className="text-2xl font-bold">Your LinkedIn launch post</h2><CopyButton text={report.linkedin}/></div><div className="mt-3"><PostShareActions text={report.linkedin} productUrl={report.site.url}/></div>{report.linkedinSample && <p className="mt-4 text-sm text-amber-200">Sample draft, based on your site details.</p>}<p className="mt-4 whitespace-pre-wrap leading-7 text-slate-200">{report.linkedin}</p></section>
 {report.paid&&report.kit?<section className="mt-10 space-y-6"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-3xl font-black">Your full launch kit</h2><CopyButton text={formatLaunchKit(report, report.kit)} label="Copy all"/></div><PlatformFixPanel key={scannedAt} id={id} scannedAt={scannedAt} detectedPlatform={detectedPlatform} initialCache={report.platformFixes ?? {}} fixes={report.kit.fixes} prompt={buildFixPrompt(report, audits, report.kit.fixes)}/><KitBlock title="LinkedIn post" text={report.kit.linkedin} share={{ text: report.kit.linkedin, productUrl: report.site.url }}/><KitBlock title="X thread" text={report.kit.xThread.join("\n\n")} share={{ text: report.kit.xThread.join("\n\n"), xText: report.kit.xThread[0] ?? "", productUrl: report.site.url }}/><KitBlock title="Product Hunt tagline" text={report.kit.tagline}/><KitBlock title="Product Hunt description" text={report.kit.description}/>{report.kit.productHuntFirstComment?<KitBlock title="Product Hunt first comment" text={report.kit.productHuntFirstComment} share={{ text: report.kit.productHuntFirstComment, productUrl: report.site.url }}/>:firstCommentError?<p role="status" className="text-sm text-amber-200">The Product Hunt first comment is unavailable. Reload to try again.</p>:null}<KitBlock title="5 alternative hooks" text={report.kit.hooks.map((x,i)=>`${i+1}. ${x}`).join("\n")}/>{hasVisualCopy(report.kit)?<LaunchVisuals id={id} siteName={getSiteName(report.site)}/>:<section className="rounded-xl border border-slate-700 p-5"><h3 className="text-xl font-bold">Launch visuals</h3><p role="status" className="mt-2 text-sm text-amber-200">Launch visuals are temporarily unavailable. Reload to try again.</p></section>}<a className="inline-block rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950" href={`/api/og/${id}`} download>Download launch image</a><a className="ml-3 inline-block rounded-xl border border-slate-600 px-5 py-3" href={`/api/kit/${id}`}>Download as .md</a></section>:locked?<section className="relative mt-10 overflow-hidden rounded-3xl border border-cyan-300/50 bg-slate-900 p-7"><div aria-hidden="true" className="pointer-events-none select-none blur-sm"><h2 className="text-3xl font-black">Your complete launch kit</h2><p className="mt-5">Every accessibility issue, suggested code fix, launch copy, X thread, Product Hunt listing and launch image.</p><div className="mt-6 h-24 rounded-xl bg-slate-700"/></div><div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 p-6 text-center"><h2 className="text-2xl font-black">Ready for the full kit?</h2><p className="mt-2 text-slate-300">All fixes + launch copy + image. One-time payment of €9.</p>{paymentError&&<p role="alert" className="mt-2 text-sm text-amber-200">{paymentError}</p>}{report.paymentStatus&&<p className="mt-2 text-sm text-slate-300">Payment status: {report.paymentStatus}</p>}<form action="/api/checkout" method="post" className="mt-4"><UnlockButton id={id}/></form></div></section>:null}
 <footer className="mt-14 border-t border-slate-800 pt-6 text-xs text-slate-500">Test mode — no real money is charged. Built with Codex · Payments by Mollie</footer></main></div>
}
function KitBlock({ title, text, share }: { title: string; text: string; share?: { text: string; productUrl: string; xText?: string } }) {
  return (
    <section className="rounded-xl border border-slate-700 p-5">
      <div className="flex justify-between gap-4"><h3 className="font-bold">{title}</h3><CopyButton text={text}/></div>
      {share && <div className="mt-3"><PostShareActions {...share}/></div>}
      <p className="mt-3 whitespace-pre-wrap text-slate-300">{text}</p>
    </section>
  );
}

function ReportBadge({ id, score }: { id: string; score: number }) {
  const reportUrl = new URL(`/report/${encodeURIComponent(id)}`, baseUrl).href;
  const badgeUrl = new URL(`/api/badge/${encodeURIComponent(id)}`, baseUrl).href;
  const alt = `Preflight launch readiness ${score}/100`;
  const markdown = `[![Preflight launch readiness](${badgeUrl})](${reportUrl})`;
  const html = `<a href="${reportUrl}"><img src="${badgeUrl}" alt="${alt}"></a>`;
  const shareText = `My site scored ${score}/100 on launch readiness with Preflight ✈️ ${reportUrl}`;

  return (
    <div className="mt-5 space-y-3">
      <XShareLink text={shareText} label="Share my score"/>
      <img src={`/api/badge/${encodeURIComponent(id)}`} width={242} height={32} alt={alt}/>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={markdown} label="Copy Markdown embed"/>
        <CopyButton text={html} label="Copy HTML embed"/>
      </div>
    </div>
  );
}
function UnlockButton({id}:{id:string}){return <div><button formAction={undefined} type="button" onClick={undefined} className="hidden"/> <a href="#" className="hidden">placeholder</a><ClientUnlock id={id}/></div>}

function buildFixPrompt(report: Report, audits: AuditItem[], fixes: NonNullable<Report["kit"]>["fixes"]) {
  if (audits.length === 0) return "";

  const fixesById = new Map(fixes.map(fix => [fix.id, fix]));
  const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
  const indent = (value: string) => value.replace(/\r?\n/g, "\n   ");
  const issues = audits.map((audit, index) => {
    const fix = fixesById.get(audit.id);
    const node = audit.nodes?.find(item => item.snippet) ?? audit.nodes?.[0];
    const why = audit.description.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    return [
      `${index + 1}. ${oneLine(audit.title)} — affects ${oneLine(fix?.affects || "users affected by this accessibility issue")}`,
      `   Selector: ${node?.selector || "Unavailable in this scan"}`,
      `   Current: ${indent(node?.snippet || audit.snippet || "Unavailable in this scan")}`,
      `   Fixed: ${indent(fix?.fix || "Determine the fix from the source code")}`,
      `   Why: ${oneLine(fix?.why || why || audit.title)}`,
    ].join("\n");
  });

  return [
    "Fix these accessibility issues in my codebase.",
    `Site: ${report.site.url} — scanned by Preflight on ${(report.scannedAt ?? report.createdAt).slice(0, 10)}.`,
    "For each issue, find the matching element in my source code using the selector and snippet, apply the fix, and keep the visual styling unchanged.",
    "",
    issues.join("\n"),
    "When you're done, list every file you changed.",
  ].join("\n");
}

function ScoreChange({ previous, current, showScores = false }: {
  previous: number | null | undefined;
  current: number | null;
  showScores?: boolean;
}) {
  if (previous == null || current == null) return null;
  const change = current - previous;
  const color = change > 0 ? "text-green-300" : change < 0 ? "text-red-300" : "text-slate-400";
  const display = change > 0 ? `▲ +${change}` : change < 0 ? `▼ ${change}` : "No change";
  const direction = change > 0 ? "up" : "down";

  return (
    <p className={`mt-2 text-sm font-semibold ${color}`}>
      <span aria-hidden="true">{showScores && change !== 0 ? `${previous} → ${current} ` : ""}{display}</span>
      <span className="sr-only">
        {change === 0 ? "No change" : `${showScores ? `From ${previous} to ${current}, ` : ""}${direction} ${Math.abs(change)} points`}
      </span>
    </p>
  );
}
