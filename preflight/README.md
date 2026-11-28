# Preflight

Next.js App Router + TypeScript + Tailwind launch-readiness scanner and launch kit generator.

## Local setup

1. `npm install`
2. `cp .env.example .env.local` and add your OpenAI key, Mollie **test** key, and optional PageSpeed Insights / Upstash credentials.
3. `npm run dev`

Without Upstash, reports are stored in an in-memory Map and disappear when the server restarts. This is local-development fallback only. Vercel deployments should use Upstash because serverless instances do not share memory.

## Deploy

Push this directory to a Git repository, import it into Vercel, add all environment variables from `.env.example`, and set `BASE_URL` to the public HTTPS deployment URL. Add a Mollie test API key (`test_...`). The webhook is configured only for HTTPS BASE_URL.

## Important implementation notes

- Public URL validation resolves DNS and rejects private/reserved IPs. Production should additionally enforce network egress restrictions and revalidate every redirect target if redirect support is added.
- PageSpeed Insights can be slow; the scan route has a 60-second max duration.
- Payment is verified server-side through Mollie on report load and webhook. The client never unlocks based on URL query parameters.
- The free scan works when PSI fails. The score is shown as pending rather than fabricated. If the HTML has fewer than 200 visible characters, the report asks for a one-sentence product description before regenerating the LinkedIn post.
- Paid content generation is triggered once after server-side paid verification. If generation fails, retry by revisiting the report after fixing the OpenAI configuration.
- `OPENAI_MODEL` defaults to `gpt-4o-mini`. Structured JSON schemas constrain the output; code enforces launch-copy length limits.
- For production, configure a persistent Upstash Redis database. Do not rely on the in-memory fallback on Vercel.
- Mollie checkout and the paid webhook must be tested with a real Mollie test-mode payment before launch.
