import { getStats } from "@/lib/store";
import { WaitlistForm } from "./waitlist-form";
import { ScanForm } from "./scan-form";
import styles from "./landing.module.css";

const features = [
  ["Accessibility", "Find barriers that make your site harder to use."],
  ["SEO & link previews", "Check how your page appears in search and when shared."],
  ["Launch copy", "Turn your page into a LinkedIn post, X thread, and Product Hunt listing."],
];

export const dynamic = "force-dynamic";

export default async function Home() {
  const { scansToday, scansTotal, waitlistCount } = await getStats();
  return (
    <main className={styles.landing}>
      <header className={styles.header}>
        <a className={styles.brand} href="/"><span aria-hidden="true">↗</span> Preflight</a>
        <nav aria-label="Main navigation">
          <a href="#checks">What we check</a>
          <a href="#pricing">Pricing</a>
          <a href="/competitive">Compare competitors</a>
          <a className={styles.outline} href="#scan">Run a scan ↗</a>
        </nav>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Website launch audit</p>
          <h1>Give your launch a <em>clean runway.</em></h1>
          <p className={styles.intro}>Check your website for accessibility, SEO, and social preview issues. Then get launch copy based on what’s actually on your page.</p>
          <a className={styles.primary} href="#scan">Check my website <span aria-hidden="true">↗</span></a>
          <p className={styles.note}>
            {scansTotal === 0 ? "Be one of the first to check your site" : `${scansToday} sites checked today · ${scansTotal} total`}
          </p>
          <p className={styles.note}>Free to start · No account needed</p>
        </div>
        <div className={styles.preview}>
          <div className={styles.previewHeader}><span>Launch readiness</span><span>Example report</span></div>
          <div className={styles.score}><strong>86</strong><span>/ 100</span></div>
          <div className={styles.meter} aria-hidden="true"><span /></div>
          <ul>
            <li><span>Accessibility</span><span>Needs attention</span></li>
            <li><span>Search optimization</span><span>Checked</span></li>
            <li><span>Social link preview</span><span>Checked</span></li>
            <li><span>LinkedIn draft</span><span>Ready</span></li>
          </ul>
        </div>
      </section>

      <section id="checks" className={styles.section}>
        <h2>See what’s ready for launch</h2>
        <div className={styles.features}>
          {features.map(([title, description]) => (
            <article key={title}><h3>{title}</h3><p>{description}</p></article>
          ))}
        </div>
      </section>

      <section id="scan" className={styles.scan}>
        <div><h2>Run your preflight</h2><p>Enter a public website URL and choose a tone for your launch copy.</p></div>
        <ScanForm />
      </section>

      <section id="pricing" className={styles.section}>
        <h2>Pricing</h2>
        <div className={styles.plans}>
          <article><h3>Free scan</h3><strong>€0</strong><p>Launch readiness score, top five accessibility issues, social preview check, and one LinkedIn post.</p></article>
          <article><h3>Full launch kit</h3><strong>€9</strong> <span>one-time</span><p>All issues with code fixes, an X thread, Product Hunt copy, five alternative hooks, and a launch image.</p></article>
        </div>
      </section>

      <section id="waitlist" className={styles.scan} aria-labelledby="waitlist-heading">
        <div>
          <h2 id="waitlist-heading">Weekly monitoring — coming soon</h2>
          <p>We'll re-check your site every week and email you if something breaks.</p>
        </div>
        <WaitlistForm initialCount={waitlistCount} />
      </section>

      <footer className={styles.footer}><span>Preflight</span><span>Test mode · No real payments</span></footer>
    </main>
  );
}
