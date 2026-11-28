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
      <div className={styles.masthead}>
        <header className={styles.header}>
          <a className={styles.brand} href="/"><span aria-hidden="true">↗</span> Preflight</a>
          <nav aria-label="Main navigation">
            <a href="#checks">What we check</a>
            <a href="/competitive">Compare competitors</a>
          </nav>
          <a className={styles.pricingLink} href="#pricing">Pricing</a>
        </header>

        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1>Launch day?<br/>Check your site first.</h1>
            <p className={styles.intro}>Check your site for accessibility, SEO, and social preview issues. Get launch copy based on what’s actually on your page.</p>
            <ScanForm />
            <p className={styles.note}>
              {scansTotal === 0 ? "Be one of the first to check your site" : `${scansToday} sites checked today · ${scansTotal} total`}
            </p>
          </div>
          <div className={styles.heroArtwork} aria-hidden="true">
            <div className={styles.phone}>
              <div className={styles.phoneScreen}>
                <div className={styles.phoneBar}>bloomstudio.example</div>
                <p className={styles.phoneBrand}>BLOOM STUDIO</p>
                <p className={styles.phoneHeadline}>Flowers for every occasion.</p>
                <img src="/hero-hydrangeas.jpg" alt="" width={800} height={800} fetchPriority="high"/>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className={styles.content}>
      <section id="checks" className={styles.section}>
        <h2>See what’s ready for launch</h2>
        <div className={styles.features}>
          {features.map(([title, description]) => (
            <article key={title}><h3>{title}</h3><p>{description}</p></article>
          ))}
        </div>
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
      </div>
    </main>
  );
}
