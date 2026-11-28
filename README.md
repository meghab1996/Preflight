# Preflight

Preflight helps founders check a website before launch and decide what to fix first. Enter a public domain such as `linear.app` to get a launch-readiness report covering accessibility, SEO, performance, and social previews.

[Open the live app](https://preflight-dusky-nu.vercel.app/) · [Try Competitive Intelligence](https://preflight-dusky-nu.vercel.app/competitive)

Built at Launch Day Paris with Codex.

## What you can do

- **Run a free scan.** See your readiness score, category scores, top accessibility findings, and social link preview. Copy a LinkedIn launch draft, share your score, or embed it as a badge.
- **Inspect the page visually.** Switch between desktop and mobile screenshots and select Lighthouse issue markers to highlight the affected elements. Findings without reliable coordinates stay in the list.
- **Compare competitors.** Start with a domain or an existing report, review suggested competitors, then compare measured Lighthouse scores, screenshots, and evidence-linked recommendations. Missing data is shown as unavailable.
- **Check site health.** Review uptime, response time, SSL, domain expiry, and hosting indicators. Re-scan to compare readiness scores with the previous scan.
- **Unlock the €9 test-mode launch kit.** Get accessibility fixes for custom code and supported site builders, copy a Codex prompt or editor checklist, generate launch copy for LinkedIn, X, and Product Hunt, and download six PNGs individually or as a ZIP.
- **Monitor a paid report.** Get 30 days of daily site health checks with Slack or Discord alerts. The homepage also has a waitlist for weekly email monitoring.

Mollie checkout runs in **test mode**. Preflight verifies payment on the server before unlocking the full kit.

## Technology

| Area | Technology |
| --- | --- |
| App and UI | Next.js App Router, React, TypeScript, Tailwind CSS, and CSS Modules |
| Audits and page evidence | Google PageSpeed Insights, Lighthouse, and Cheerio |
| AI | OpenAI API for launch copy, fixes, competitor discovery, and recommendations |
| Storage | Upstash Redis with an in-memory fallback for local report development |
| Checkout | Mollie hosted checkout and webhooks |
| Hosting and scheduled checks | Vercel and Vercel Cron |

## Run locally

Clone the repository and run these commands from the app directory:

```sh
cd preflight
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` for the copy step. Add your credentials to `.env.local` and open [localhost:3000](http://localhost:3000). Run `npm run build` to check the production build.

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Launch copy, paid AI content, and Competitive Intelligence |
| `OPENAI_MODEL` | Optional model override for supported writing and analysis calls. Defaults to `gpt-4o-mini`. |
| `PSI_API_KEY` | Google PageSpeed Insights key for audits and screenshots |
| `MOLLIE_API_KEY` | Mollie **test** API key for the paid kit |
| `BASE_URL` | Public app URL for links and checkout callbacks |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Persistent storage for reports, monitoring, and comparisons |
| `CRON_SECRET` | Secret protecting the scheduled monitoring endpoint |

Keep credentials in environment variables and out of Git. The local in-memory fallback resets when the server restarts. Monitoring needs Redis. When PageSpeed is unavailable, the report can still show page content and the social preview.

## Deploy on Vercel

1. Import the GitHub repository and set the **Root Directory** to `preflight`.
2. Configure the Production environment variables, including persistent Upstash Redis and a Mollie test key.
3. Set `BASE_URL` to the public HTTPS deployment URL and redeploy after environment changes.
4. Run a live free scan, then complete a Mollie test payment and verify that the paid kit unlocks.

The monitoring cron runs at **07:00 UTC** from `preflight/vercel.json`. That corresponds to 08:00 in Paris in winter and 09:00 during daylight saving time.
