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
    return {id:ref.id,title:a.title||ref.id,description:a.description||"",score:typeof a.score==="number"?a.score:null,weight:ref.weight||0,elements:a.details?.items?.length||0,snippet:(a.details?.items||[]).slice(0,2).map((x:any)=>x.node?.snippet).filter(Boolean).join("\n")};
  }).filter(Boolean).sort((a:AuditItem,b:AuditItem)=>b.weight-a.weight);
  return {accessibility:score("accessibility"),seo:score("seo"),performance:score("performance"),bestPractices:score("best-practices"),audits};
}
