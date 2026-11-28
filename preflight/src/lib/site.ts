import * as cheerio from "cheerio";
import type { SiteData } from "./types";
export async function readSite(url: string): Promise<SiteData> {
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),10_000);
  try {
    const res=await fetch(url,{signal:controller.signal,redirect:"manual",headers:{"user-agent":"Mozilla/5.0 (compatible; PreflightBot/1.0; +https://example.com)","accept":"text/html,application/xhtml+xml"}});
    if (res.status>=300 && res.status<400) {
      const loc=res.headers.get("location");
      if (loc) throw new Error("The site redirects. Please enter its final public URL.");
    }
    if (!res.ok) throw new Error(`The website returned ${res.status}.`);
    const type=res.headers.get("content-type")||"";
    if (!type.includes("text/html")) throw new Error("That URL did not return an HTML page.");
    const html=(await res.text()).slice(0,2_000_000);
    const $=cheerio.load(html);
    const meta=(name:string,attr="content")=>$(`meta[name="${name}"]`).attr(attr)||"";
    const prop=(name:string)=>$(`meta[property="${name}"]`).attr("content")||"";
    const title=$("title").first().text().trim();
    const description=meta("description");
    const ogTitle=prop("og:title"); const ogDescription=prop("og:description"); const ogImage=prop("og:image"); const twitterCard=meta("twitter:card");
    const h1=$("h1").first().text().trim(); const h2s=$("h2").map((_,e)=>$(e).text().trim()).get().filter(Boolean).slice(0,12);
    $("script,style,noscript,svg,nav,footer,header,iframe").remove();
    const text=$("body").text().replace(/\s+/g," ").trim().slice(0,3000);
    return {url,title,description,ogTitle,ogDescription,ogImage,twitterCard,h1,h2s,text};
  } finally { clearTimeout(timer); }
}
