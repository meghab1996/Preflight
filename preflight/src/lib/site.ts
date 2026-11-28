import { readPublicHealthUrl, withinHealthTimeout } from "./health-network";
import { detectPlatform } from "./detectPlatform";
import colorString from "color-string";
import { defaultBrandColor, getSiteName } from "./visuals";
import * as cheerio from "cheerio";
import type { SiteData } from "./types";
import type { Platform } from "./platforms";
export async function readSite(input: string): Promise<SiteData & { detectedPlatform: Platform }> {
  const response = await withinHealthTimeout(10_000, signal =>
    readPublicHealthUrl(new URL(input), signal, true, {
      accept: "text/html,application/xhtml+xml",
      userAgent: "Mozilla/5.0 (compatible; PreflightBot/1.0; +https://example.com)",
      maxBytes: 2_000_000,
      truncateBody: true,
    }));
  if ([401, 403, 429].includes(response.status)) {
    throw new Error(`The website restricted automated access (HTTP ${response.status}). Try a publicly accessible page.`);
  }
  if (response.status < 200 || response.status >= 300) throw new Error(`The website returned HTTP ${response.status}.`);
  if (!/text\/html|application\/xhtml\+xml/i.test(String(response.headers["content-type"] ?? ""))) {
    throw new Error("That URL did not return an HTML page.");
  }
  const url = response.url;
  const html = response.body ?? "";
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
