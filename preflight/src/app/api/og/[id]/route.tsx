import {ImageResponse} from "next/og";
import {getReport} from "@/lib/store";
export const runtime="nodejs";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const r=await getReport(id);if(!r)return new Response("Not found",{status:404});
 const score=r.scores.overall;
 return new ImageResponse(<div style={{width:"1200px",height:"630px",display:"flex",flexDirection:"column",justifyContent:"space-between",padding:"72px",background:"#0b1020",color:"#f8fafc",fontFamily:"Arial"}}>
  <div style={{fontSize:24,color:"#67e8f9",letterSpacing:8}}>✳ PREFLIGHT</div>
  <div style={{display:"flex",flexDirection:"column",gap:24}}><div style={{fontSize:64,fontWeight:800}}>{r.site.title||r.site.url}</div><div style={{fontSize:34,color:"#cbd5e1"}}>{r.site.description||r.site.h1||"Ready for launch?"}</div></div>
  <div style={{display:"flex",alignItems:"center",fontSize:28,background:"#164e63",padding:"18px 28px",borderRadius:18,width:"fit-content"}}>Launch ready ✓ {score===null?"Audit pending":`${score}/100`}</div>
 </div>,{width:1200,height:630});
}
