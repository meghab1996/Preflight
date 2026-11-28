import type { AuditItem } from "./types";
export async function runPsi(url:string) {
  const p=new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  p.searchParams.set("url",url); p.searchParams.set("strategy","mobile");
  ["ACCESSIBILITY","SEO","PERFORMANCE","BEST_PRACTICES"].forEach(c=>p.searchParams.append("category",c));
  if(process.env.PSI_API_KEY)p.searchParams.set("key",process.env.PSI_API_KEY);
  const res=await fetch(p,{signal:AbortSignal.timeout(50_000),cache:"no-store"});
  if(!res.ok)throw new Error(`PageSpeed Insights returned ${res.status}`);
  const json=await res.json(); const lr=json.lighthouseResult; const cats=lr.categories;
  const score=(k:string)=>typeof cats[k]?.score==="number"?Math.round(cats[k].score*100):null;
  const refs=cats.accessibility?.auditRefs||[];
  const audits:AuditItem[]=refs.map((ref:any)=>{
    const a=lr.audits[ref.id]; if(!a)return null;
    const nodes: NonNullable<AuditItem["nodes"]> = (a.details?.items ?? []).flatMap((item: { node?: { selector?: string; snippet?: string } }) => item.node ? [{ selector: item.node.selector, snippet: item.node.snippet }] : []);
    return {nodes,id:ref.id,title:a.title||ref.id,description:a.description||"",score:typeof a.score==="number"?a.score:null,weight:ref.weight||0,elements:a.details?.items?.length||0,snippet:(a.details?.items||[]).slice(0,2).map((x:any)=>x.node?.snippet).filter(Boolean).join("\n")};
  }).filter(Boolean).sort((a:AuditItem,b:AuditItem)=>b.weight-a.weight);
  const data = lr.audits["final-screenshot"]?.details?.data;
  const screenshot = typeof data === "string" && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data) ? data : null;
  return {screenshot,accessibility:score("accessibility"),seo:score("seo"),performance:score("performance"),bestPractices:score("best-practices"),audits};
}
