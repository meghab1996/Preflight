import {nanoid} from "nanoid";
import {NextResponse} from "next/server";
import {safeUrl} from "@/lib/security";
import {readSite} from "@/lib/site";
import {runPsi} from "@/lib/psi";
import {writeFree} from "@/lib/ai";
import {saveReport} from "@/lib/store";
import type {Report,Tone} from "@/lib/types";
export const maxDuration=60;
export async function POST(req:Request){
 try{
  const body=await req.json();const url=await safeUrl(body.url);const tone:Tone=["Professional","Friendly","Bold"].includes(body.tone)?body.tone:"Friendly";
  const id=nanoid(10);
  const [site,psiResult]=await Promise.allSettled([readSite(url),runPsi(url)]);
  if(site.status==="rejected")throw site.reason;
  const psi=psiResult.status==="fulfilled"?psiResult.value:null;
  const s=site.value;const social=[s.ogTitle,s.ogDescription,s.ogImage,s.twitterCard].filter(Boolean).length*25;
  const scores={accessibility:psi?.accessibility??null,seo:psi?.seo??null,performance:psi?.performance??null,bestPractices:psi?.bestPractices??null,social,overall:psi?Math.round((psi.accessibility??0)*.4+(psi.seo??0)*.2+(psi.performance??0)*.2+social*.2):null};
  const linkedin=await writeFree(s,tone);
  const report:Report={id,createdAt:new Date().toISOString(),tone,site:s,language:"auto",scores,audits:psi?.audits??[],psiAvailable:!!psi,psiMessage:psi?undefined:"PageSpeed Insights was unavailable. Your site content and social preview were still checked.",linkedin,paid:false};
  await saveReport(report);return NextResponse.json({id});
 }catch(e:any){return NextResponse.json({error:e.message||"Unable to scan this website."},{status:400});}
}
