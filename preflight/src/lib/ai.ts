import OpenAI from "openai";
import type { Report, Tone, SiteData } from "./types";
const client=()=>new OpenAI({apiKey:process.env.OPENAI_API_KEY});
const model=()=>process.env.OPENAI_MODEL||"gpt-4o-mini";
const siteFacts=(s:SiteData,description?:string)=>JSON.stringify({url:s.url,title:s.title,description:s.description,ogTitle:s.ogTitle,ogDescription:s.ogDescription,h1:s.h1,h2s:s.h2s,visibleText:s.text,founderDescription:description||""});
export async function writeFree(s:SiteData,tone:Tone,description?:string) {
  if (!process.env.OPENAI_API_KEY) return "Add OPENAI_API_KEY to generate a launch post. Your site scan is saved.";
  const r=await client().chat.completions.create({model:model(),temperature:0.6,response_format:{type:"json_schema",json_schema:{name:"free_post",strict:true,schema:{type:"object",properties:{linkedin:{type:"string"}},required:["linkedin"],additionalProperties:false}}},messages:[
    {role:"system",content:`Write one natural LinkedIn launch post. Detect and use the language of the supplied site content; default to English. Tone: ${tone}. Use only supplied facts. Never invent features, metrics, customers or testimonials. No hype words. Maximum 2 emojis.`},
    {role:"user",content:siteFacts(s,description)}
  ]});
  return JSON.parse(r.choices[0].message.content||'{"linkedin":""}').linkedin as string;
}
export async function writePaid(report:Report) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is required to generate the full kit.");
  const failed=report.audits.filter(a=>a.score!==null&&a.score<1).slice(0,15);
  const schema={type:"object",properties:{
    linkedin:{type:"string"},xThread:{type:"array",items:{type:"string"},minItems:3,maxItems:6},
    tagline:{type:"string"},description:{type:"string"},hooks:{type:"array",items:{type:"string"},minItems:5,maxItems:5},
    fixes:{type:"array",items:{type:"object",properties:{id:{type:"string"},problem:{type:"string"},affects:{type:"string"},snippet:{type:"string"},fix:{type:"string"}},required:["id","problem","affects","snippet","fix"],additionalProperties:false}}
  },required:["linkedin","xThread","tagline","description","hooks","fixes"],additionalProperties:false};
  const prompt=`Create a factual launch kit and fixes. Tone ${report.tone}. Use only site facts; no invented claims. Detect the language from the site content and use it; default to English. LinkedIn <=3000 chars; each X post <=280 chars; tagline <=60 chars; Product Hunt description <=260 chars; exactly five hooks. Return a fix for each audit supplied, preserving its id. Explain who is affected. Fixed snippet must be a corrected HTML snippet based on supplied offending snippet; if no snippet, give a safe generic example and say it is illustrative.`;
  let result:any;
  for(let attempt=0;attempt<2;attempt++){
    const r=await client().chat.completions.create({model:model(),temperature:0.5,response_format:{type:"json_schema",json_schema:{name:"launch_kit",strict:true,schema}},messages:[{role:"system",content:prompt},{role:"user",content:JSON.stringify({site:siteFacts(report.site,report.productDescription),audits:failed.map(a=>({id:a.id,title:a.title,description:a.description,snippet:a.snippet}))})}]});
    result=JSON.parse(r.choices[0].message.content||"{}");
    const valid=result.linkedin?.length<=3000&&result.xThread?.length>=3&&result.xThread?.length<=6&&result.xThread.every((x:string)=>x.length<=280)&&result.tagline?.length<=60&&result.description?.length<=260&&result.hooks?.length===5;
    if(valid) break;
    if(attempt===1){
      result.linkedin=cut(result.linkedin,3000); result.xThread=(result.xThread||[]).slice(0,6).map((x:string)=>cut(x,280));
      result.tagline=cut(result.tagline,60); result.description=cut(result.description,260);
    }
  }
  return result;
}
function cut(s:string,n:number){if(!s||s.length<=n)return s||"";const t=s.slice(0,n+1);const i=Math.max(t.lastIndexOf(". "),t.lastIndexOf("! "),t.lastIndexOf("? "));return t.slice(0,i>n*0.55?i+1:n).trim();}
