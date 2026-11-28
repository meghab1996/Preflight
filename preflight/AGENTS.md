# Preflight — hackathon build spec

> Paste your product URL. Preflight checks your site is ready to launch (accessibility, SEO, social preview), then writes your launch posts.

Context: one-day hackathon (Launch Day Paris). Hand-in is 17:45. A working end-to-end flow beats polish. Deploy early, then iterate.
Hard requirements from the rules: built with Codex, and a working Mollie test payment (Mollie Checkout or payment link).

---

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Deploy on Vercel
- Storage: Upstash Redis (`@upstash/redis`), one JSON object per report, key `report:{id}`. If the Upstash env vars are missing, fall back to an in-memory `Map` (local dev only).
- Audits: Google PageSpeed Insights API v5
- Site reading: `fetch` + `cheerio`
- AI: OpenAI API with structured outputs (JSON schema). Model name from env `OPENAI_MODEL`.
- Payments: `@mollie/api-client`
- Launch image: `ImageResponse` from `next/og`
- IDs: `nanoid`

## Environment variables

```
OPENAI_API_KEY=
OPENAI_MODEL=
MOLLIE_API_KEY=test_xxx          # test key only
PSI_API_KEY=                     # optional but recommended (free, Google Cloud console)
BASE_URL=https://your-app.vercel.app
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

Add a `.env.example` with these names. Never commit real keys.

---

## User flow

### 1. Landing page `/`

Use this copy:

- **Headline:** Launch day? Check your site first.
- **Subheadline:** Preflight scans your site for accessibility, SEO and social preview problems — then writes your LinkedIn post, X thread and Product Hunt blurb from what's actually on your page.
- **Input:** URL field (label: "Your product URL"), button: **Run preflight**
- **How it works (3 steps):** 1. Paste your URL · 2. Get your launch readiness score · 3. Fix what matters and launch with ready-made posts
- **Pricing:**
  - **Free** — Launch readiness score · Top 5 accessibility issues · Social preview check · 1 LinkedIn post
  - **Full kit — €9** — Every issue with the code fix · X thread · Product Hunt tagline + description · 5 alternative hooks · Launch image (1200×630)
- **Why it matters (small section):** Since June 2025, the European Accessibility Act requires many businesses selling online in the EU to make their sites accessible. And a broken link preview kills a launch post.
- **Footer:** "Test mode — no real money is charged." · "Built with Codex · Payments by Mollie"

### 2. `POST /api/scan` `{ url }`

1. Validate: `http`/`https` only; reject `localhost`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1` (SSRF protection). Normalise the URL.
2. Create `id = nanoid(10)`.
3. Run in parallel:
   - **PSI:** `GET https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url={url}&strategy=mobile&category=ACCESSIBILITY&category=SEO&category=PERFORMANCE&category=BEST_PRACTICES&key={PSI_API_KEY}` (omit `key` if not set). Read `lighthouseResult.categories.*.score` (0–1) and `lighthouseResult.audits`.
   - **Site read:** fetch HTML (10 s timeout, normal browser user-agent). With cheerio extract: `title`, `meta[name=description]`, `og:title`, `og:description`, `og:image`, `twitter:card`, first `h1`, `h2`s, and up to ~3,000 chars of visible body text (strip scripts/styles/nav/footer).
   - **Thin content fallback:** many hackathon sites (Lovable, Vite, React SPAs) are rendered client-side, so the raw HTML has almost no text. If the extracted visible text is under ~200 characters, the report page shows a textarea "Describe your product in one sentence" and a "Write my posts" button; the posts are then generated from that description plus whatever meta/OG tags exist.
4. One AI call → the free LinkedIn post (see AI rules below). The landing form also has a **tone** select (Professional / Friendly / Bold, default Friendly) that is passed to every AI call and stored on the report.
5. Save the report, return `{ id }`. Client navigates to `/report/{id}`.

PSI can take 15–40 s. Set `export const maxDuration = 60` on the route. On the client show progress steps: "Checking accessibility…" → "Reading your site…" → "Writing your launch post…".

If PSI fails, still save a report from the site read and show a friendly message for the audit part.

### 3. Report page `/report/[id]` — free section

- **Launch readiness score (0–100)** = accessibility 40% + SEO 20% + performance 20% + social preview 20%.
  Social preview score: `og:title`, `og:description`, `og:image`, `twitter:card` — 25 points each.
- Four category score rings.
- **Top 5 accessibility issues:** failed audits from the accessibility category (`score < 1`, ordered by the category's `auditRefs[].weight`, highest first). For each: plain-English title, number of affected elements (`details.items.length`).
- **Social preview check:** a mock LinkedIn link card rendered from the OG tags; clearly flag any missing tag.
- **Free LinkedIn post** with a Copy button.
- **Locked section:** blurred preview of the full kit with the button **Unlock full kit — €9**.

### 4. `POST /api/checkout` `{ id }`

```ts
const payment = await mollie.payments.create({
  amount: { currency: 'EUR', value: '9.00' },
  description: 'Preflight full kit',
  redirectUrl: `${BASE_URL}/report/${id}`,
  webhookUrl: `${BASE_URL}/api/mollie/webhook`, // only include when BASE_URL is https and public
  metadata: { reportId: id },
});
```

Store `payment.id` on the report. Return `payment.getCheckoutUrl()`; the client redirects to it.

### 5. Unlocking — server side only

When `/report/[id]` loads and the report has a `paymentId` but is not marked paid: fetch the payment from Mollie. If `status === 'paid'`, mark the report paid, generate the paid content (once), and show it.
**Never unlock from a query parameter or client state.**
Show a clear state for `open` / `failed` / `canceled` / `expired` with a "Try again" button.

### 6. `POST /api/mollie/webhook`

Body is form-encoded with `id`. Fetch the payment; if paid, mark `metadata.reportId` as paid. Always return 200.

### 7. Paid section

- **All failed accessibility audits (cap 15)**, each with:
  - plain-English problem and who it affects (e.g. screen reader users, low-vision users)
  - the offending HTML from PSI `details.items[].node.snippet` (first 1–2 items)
  - an AI-generated **fixed snippet** + one-line explanation
  - Do this in **one** batched AI call.
- **Launch kit:**
  - LinkedIn post — ≤ 3,000 characters
  - X thread — 3 to 6 posts, each ≤ 280 characters
  - Product Hunt tagline — ≤ 60 characters
  - Product Hunt description — ≤ 260 characters
  - 5 alternative opening hooks
  - **Validate every length in code after generation.** If something is over, re-ask once; if still over, cut at a sentence boundary.
- **Launch image:** `GET /api/og/[id]` → 1200×630 PNG with product name, tagline, and a badge like "Launch ready ✓ 92/100". Download button.
- **Copy** buttons on every block + **Download as .md** for the whole kit.

---

## AI rules

- Use only facts from the extracted site content. No invented features, numbers, customers or testimonials.
- Tone: confident and human. No hype words ("revolutionary", "game-changer", "unlock the power"). Max 2 emojis per post.
- Write in the site's language (detect from content; default English).
- Always request structured JSON output with a schema.

## UI rules

- We sell accessibility, so **our own pages must score ≥ 95 on accessibility**: semantic HTML, labelled inputs, visible focus states, WCAG AA contrast, alt text, keyboard-friendly.
- Clean, modern, high contrast, mobile responsive.
- Loading, error and empty states for every async step.

## Build order (cut from the bottom if short on time)

1. Landing + scan + free report
2. Mollie checkout + server-side unlock (**required by the rules — must work**)
3. Paid fixes + launch kit
4. Launch image
5. Markdown download, polish
6. Optional "Launch page check" in the paid AI call: from the extracted text, rate (good / needs work) whether the value proposition is clear, whether there is a visible call to action, and whether there is an email or waitlist signup — one line of advice each.

## Done when

- Deployed URL works end to end on a real website
- A Mollie test payment completes and unlocks the kit
- Preflight's own landing page scores ≥ 95 accessibility in PageSpeed Insights