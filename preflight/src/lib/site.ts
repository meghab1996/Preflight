import { detectPlatform } from "./detectPlatform";
import colorString from "color-string";
import { defaultBrandColor, getSiteName } from "./visuals";
import * as cheerio from "cheerio";
import type { SiteData } from "./types";
import type { Platform } from "./platforms";
export async function readSite(url: string): Promise<SiteData & { detectedPlatform: Platform }> {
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
    const detectedPlatform = detectPlatform(html, url, $);
    $("script,style,noscript,svg,nav,footer,header,iframe").remove();
    const text=$("body").text().replace(/\s+/g," ").trim().slice(0,3000);
    const siteName = getSiteName({ siteName: prop("og:site_name"), title, url });
    const brandColor = normalizeBrandColor(meta("theme-color"));
    return {url,title,description,ogTitle,ogDescription,ogImage,twitterCard,h1,h2s,text,siteName,brandColor,detectedPlatform};
  } finally { clearTimeout(timer); }
}

function normalizeBrandColor(input: string) {
  const parsed = colorString.get(input.trim().toLowerCase());
  if (!parsed) return defaultBrandColor;

  const [first, second, third, alpha = 1] = parsed.value;
  let channels = [first, second, third];
  if (parsed.model === "hsl") {
    const lightness = third / 100;
    const amplitude = (second / 100) * Math.min(lightness, 1 - lightness);
    channels = [0, 8, 4].map(offset => {
      const k = (offset + first / 30) % 12;
      return 255 * (lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    });
  } else if (parsed.model === "hwb") {
    const white = second / 100;
    const black = third / 100;
    channels = [0, 8, 4].map(offset => {
      if (white + black >= 1) return 255 * white / (white + black);
      const k = (offset + first / 30) % 12;
      const hue = (1 - Math.max(-1, Math.min(k - 3, 9 - k, 1))) / 2;
      return 255 * (white + hue * (1 - white - black));
    });
  }
  return "#" + channels.map(channel => Math.round(channel * alpha + 255 * (1 - alpha)).toString(16).padStart(2, "0")).join("");
}
