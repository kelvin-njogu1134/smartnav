/**
 * Penya landing page.
 *
 * Sections: Navbar · Hero · About · How it works · Footer
 *
 * "Start" / "Start navigating" sets location.hash = "#app" which the
 * root router picks up and swaps in the navigation app.
 */

import { useState, useEffect } from "react";
import { Menu, X, MapPin, Route, Navigation } from "lucide-react";
import Logo from "./Logo";

/* ── helpers ────────────────────────────────────────────────────────────── */

function goToApp(e: React.MouseEvent) {
  e.preventDefault();
  window.location.hash = "#app";
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

/* ── Road illustration ──────────────────────────────────────────────────── */
// Original SVG: a straight road with lane markings converging to a vanishing
// point, flanked by two tall buildings drawn in outline, under an open sky.
// All geometry is original — no assets from any third party.
function RoadIllustration() {
  return (
    <svg
      viewBox="0 0 480 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ width: "100%", maxWidth: 480, height: "auto" }}
    >
      {/* Sky */}
      <rect width="480" height="320" fill="#EEF7F2" rx="16" />

      {/* Sun */}
      <circle cx="400" cy="60" r="32" fill="#FFD23F" opacity="0.6" />

      {/* Far buildings (silhouette) */}
      <rect x="60"  y="110" width="50" height="100" fill="#C8DDD2" rx="2" />
      <rect x="68"  y="118" width="10" height="12"  fill="#fff" opacity="0.6" />
      <rect x="84"  y="118" width="10" height="12"  fill="#fff" opacity="0.6" />
      <rect x="68"  y="136" width="10" height="12"  fill="#fff" opacity="0.4" />
      <rect x="84"  y="136" width="10" height="12"  fill="#fff" opacity="0.4" />

      <rect x="370" y="90"  width="60" height="120" fill="#C8DDD2" rx="2" />
      <rect x="378" y="100" width="12" height="14"  fill="#fff" opacity="0.6" />
      <rect x="396" y="100" width="12" height="14"  fill="#fff" opacity="0.6" />
      <rect x="378" y="120" width="12" height="14"  fill="#fff" opacity="0.4" />
      <rect x="396" y="120" width="12" height="14"  fill="#fff" opacity="0.4" />
      <rect x="378" y="140" width="12" height="14"  fill="#fff" opacity="0.3" />

      {/* Ground */}
      <rect x="0" y="210" width="480" height="110" fill="#D6E8DC" />

      {/* Road surface */}
      <path d="M 170 320 L 240 170 L 310 320 Z" fill="#9AA5A0" />
      {/* Road border lines */}
      <line x1="170" y1="320" x2="240" y2="170" stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />
      <line x1="310" y1="320" x2="240" y2="170" stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />
      {/* Centre lane markings */}
      <line x1="240" y1="320" x2="240" y2="170" stroke="#FFD23F" strokeWidth="2.5" strokeDasharray="14 10" />

      {/* Arrow on road pointing forward */}
      <polygon points="240,185 233,203 237,203 237,220 243,220 243,203 247,203" fill="#0B5D3B" opacity="0.85" />

      {/* Left kerb building */}
      <rect x="30"  y="160" width="140" height="160" fill="#B8CFC4" rx="3" />
      <rect x="40"  y="172" width="18" height="22"   fill="#fff" opacity="0.55" />
      <rect x="66"  y="172" width="18" height="22"   fill="#fff" opacity="0.55" />
      <rect x="92"  y="172" width="18" height="22"   fill="#fff" opacity="0.4" />
      <rect x="40"  y="204" width="18" height="22"   fill="#fff" opacity="0.4" />
      <rect x="66"  y="204" width="18" height="22"   fill="#fff" opacity="0.3" />
      <rect x="92"  y="204" width="18" height="22"   fill="#fff" opacity="0.3" />

      {/* Right kerb building */}
      <rect x="310" y="150" width="150" height="170" fill="#B8CFC4" rx="3" />
      <rect x="320" y="162" width="20" height="24"   fill="#fff" opacity="0.55" />
      <rect x="348" y="162" width="20" height="24"   fill="#fff" opacity="0.55" />
      <rect x="376" y="162" width="20" height="24"   fill="#fff" opacity="0.4" />
      <rect x="320" y="196" width="20" height="24"   fill="#fff" opacity="0.4" />
      <rect x="348" y="196" width="20" height="24"   fill="#fff" opacity="0.3" />
      <rect x="376" y="196" width="20" height="24"   fill="#fff" opacity="0.3" />

      {/* Traffic lights */}
      <rect x="155" y="175" width="8"  height="34" fill="#6B8A7A" rx="1" />
      <rect x="152" y="162" width="14" height="26" fill="#2E4A3A" rx="3" />
      <circle cx="159" cy="168" r="3.5" fill="#D93025" />
      <circle cx="159" cy="176" r="3.5" fill="#FFD23F" />
      <circle cx="159" cy="184" r="3.5" fill="#0B5D3B" />

      {/* Route highlight ribbon coming from top */}
      <path d="M228 0 Q240 80 240 170" stroke="#0B5D3B" strokeWidth="4" strokeDasharray="8 6" opacity="0.35" />
    </svg>
  );
}

/* ── Navbar ─────────────────────────────────────────────────────────────── */
function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <style>{`
        .lp-nav {
          position: sticky;
          top: 0;
          z-index: 100;
          background: var(--c-green, #0B5D3B);
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 64px;
          transition: box-shadow 0.2s;
        }
        .lp-nav[data-scrolled="true"] {
          box-shadow: 0 2px 16px rgba(0,0,0,0.25);
        }
        .lp-nav__brand {
          display: flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          color: #fff;
          font-weight: 800;
          font-size: 1.25rem;
          letter-spacing: -0.02em;
        }
        .lp-nav__links {
          display: flex;
          gap: 32px;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .lp-nav__links a {
          color: rgba(255,255,255,0.85);
          text-decoration: none;
          font-weight: 600;
          font-size: 0.95rem;
          transition: color 0.15s;
        }
        .lp-nav__links a:hover { color: #FFD23F; }
        .lp-nav__start {
          background: #FFD23F;
          color: #10231A;
          font-weight: 800;
          font-size: 0.95rem;
          border: none;
          border-radius: 10px;
          padding: 0 20px;
          min-height: 48px;
          cursor: pointer;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          white-space: nowrap;
          transition: background 0.15s, transform 0.1s;
        }
        .lp-nav__start:hover { background: #e6b800; }
        .lp-nav__start:active { transform: scale(0.97); }
        .lp-nav__hamburger {
          display: none;
          background: none;
          border: none;
          color: #fff;
          cursor: pointer;
          padding: 8px;
          border-radius: 8px;
          min-width: 44px;
          min-height: 44px;
          align-items: center;
          justify-content: center;
        }
        .lp-nav__drawer {
          display: none;
          position: fixed;
          top: 64px;
          left: 0; right: 0;
          background: var(--c-green, #0B5D3B);
          border-top: 1px solid rgba(255,255,255,0.12);
          padding: 16px 24px 24px;
          flex-direction: column;
          gap: 4px;
          z-index: 99;
          box-shadow: 0 8px 24px rgba(0,0,0,0.25);
        }
        .lp-nav__drawer a {
          color: rgba(255,255,255,0.9);
          text-decoration: none;
          font-weight: 600;
          font-size: 1.05rem;
          padding: 12px 0;
          min-height: 48px;
          display: flex;
          align-items: center;
          border-bottom: 1px solid rgba(255,255,255,0.1);
        }
        .lp-nav__drawer a:last-of-type { border-bottom: none; }

        @media (max-width: 600px) {
          .lp-nav__links  { display: none; }
          .lp-nav__hamburger { display: inline-flex; }
          .lp-nav__drawer[data-open="true"] { display: flex; }
        }
      `}</style>

      <nav className="lp-nav" data-scrolled={String(scrolled)} aria-label="Main navigation">
        {/* Brand */}
        <a href="/" className="lp-nav__brand" onClick={(e) => { e.preventDefault(); scrollTo("hero"); }}>
          <Logo size={32} />
          Penya
        </a>

        {/* Desktop links */}
        <ul className="lp-nav__links" role="list">
          <li><a href="#about"       onClick={(e) => { e.preventDefault(); scrollTo("about"); }}>About</a></li>
          <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo("how-it-works"); }}>How it works</a></li>
        </ul>

        {/* CTA */}
        <a href="#app" className="lp-nav__start" onClick={goToApp}>Start</a>

        {/* Mobile hamburger */}
        <button
          className="lp-nav__hamburger"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {/* Mobile drawer */}
      <div className="lp-nav__drawer" data-open={String(menuOpen)} role="menu">
        <a href="#about"        role="menuitem" onClick={(e) => { e.preventDefault(); scrollTo("about");        setMenuOpen(false); }}>About</a>
        <a href="#how-it-works" role="menuitem" onClick={(e) => { e.preventDefault(); scrollTo("how-it-works"); setMenuOpen(false); }}>How it works</a>
      </div>
    </>
  );
}

/* ── Hero ───────────────────────────────────────────────────────────────── */
function Hero() {
  return (
    <>
      <style>{`
        .lp-hero {
          background: var(--bg-page, #F5F7F5);
          padding: clamp(48px, 10vw, 100px) 24px clamp(48px, 8vw, 80px);
          display: grid;
          grid-template-columns: 1fr;
          gap: 40px;
          align-items: center;
          max-width: 1100px;
          margin: 0 auto;
        }
        @media (min-width: 720px) {
          .lp-hero { grid-template-columns: 1fr 1fr; gap: 60px; }
        }
        .lp-hero__text { display: flex; flex-direction: column; gap: 20px; }
        .lp-hero__headline {
          font-weight: 800;
          font-size: clamp(2.2rem, 6vw, 3.75rem);
          line-height: 1.08;
          color: var(--c-ink, #10231A);
          letter-spacing: -0.025em;
        }
        .lp-hero__headline em {
          font-style: normal;
          color: var(--c-green, #0B5D3B);
        }
        .lp-hero__sub {
          font-size: clamp(1rem, 2.5vw, 1.2rem);
          color: var(--text-muted, #2E4A3A);
          line-height: 1.55;
          max-width: 44ch;
        }
        .lp-hero__cta {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: var(--c-green, #0B5D3B);
          color: #fff;
          font-weight: 800;
          font-size: 1.05rem;
          border: none;
          border-radius: 12px;
          padding: 0 28px;
          height: 52px;
          cursor: pointer;
          text-decoration: none;
          align-self: flex-start;
          transition: background 0.15s, transform 0.1s;
        }
        .lp-hero__cta:hover  { background: #084D30; }
        .lp-hero__cta:active { transform: scale(0.97); }
        .lp-hero__art {
          display: flex;
          justify-content: center;
          align-items: center;
        }
      `}</style>

      <section id="hero" className="lp-hero" aria-labelledby="hero-heading">
        <div className="lp-hero__text">
          <h1 className="lp-hero__headline" id="hero-heading">
            <em>Penya</em> through<br />traffic.
          </h1>
          <p className="lp-hero__sub">
            Penya compares live routes using real Nairobi traffic data and
            guides you turn by turn — so you spend less time stuck and more
            time moving.
          </p>
          <a href="#app" className="lp-hero__cta" onClick={goToApp}>
            <Navigation size={20} />
            Start navigating
          </a>
        </div>
        <div className="lp-hero__art">
          <RoadIllustration />
        </div>
      </section>
    </>
  );
}

/* ── About ──────────────────────────────────────────────────────────────── */
function About() {
  return (
    <>
      <style>{`
        .lp-about {
          background: var(--c-green, #0B5D3B);
          color: #fff;
          padding: clamp(48px, 8vw, 88px) 24px;
        }
        .lp-about__inner {
          max-width: 760px;
          margin: 0 auto;
        }
        .lp-about__label {
          font-size: 0.8rem;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #FFD23F;
          margin-bottom: 16px;
        }
        .lp-about__heading {
          font-size: clamp(1.6rem, 4vw, 2.4rem);
          font-weight: 800;
          line-height: 1.15;
          margin-bottom: 20px;
          letter-spacing: -0.02em;
        }
        .lp-about__body {
          font-size: clamp(1rem, 2.2vw, 1.1rem);
          line-height: 1.65;
          color: rgba(255,255,255,0.88);
          max-width: 60ch;
        }
        .lp-about__body p + p { margin-top: 14px; }
      `}</style>

      <section id="about" className="lp-about" aria-labelledby="about-heading">
        <div className="lp-about__inner">
          <div className="lp-about__label" aria-hidden="true">About</div>
          <h2 className="lp-about__heading" id="about-heading">
            Built for Nairobi drivers.
          </h2>
          <div className="lp-about__body">
            <p>
              Penya is a free, browser-based navigation tool made for people
              who drive in Nairobi. It uses live traffic data to compare
              alternative routes, picks the fastest one, and walks you through
              each turn with voice instructions.
            </p>
            <p>
              No account needed. No app to install. Open it in any modern
              browser, enter your destination, and go.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

/* ── How it works ───────────────────────────────────────────────────────── */
interface StepProps {
  number: string;
  icon: React.ReactNode;
  heading: string;
  body: string;
}

function Step({ number, icon, heading, body }: StepProps) {
  return (
    <div className="lp-step">
      <div className="lp-step__icon" aria-hidden="true">{icon}</div>
      <div className="lp-step__num" aria-hidden="true">{number}</div>
      <h3 className="lp-step__heading">{heading}</h3>
      <p className="lp-step__body">{body}</p>
    </div>
  );
}

function HowItWorks() {
  return (
    <>
      <style>{`
        .lp-hiw {
          background: var(--bg-page, #F5F7F5);
          padding: clamp(48px, 8vw, 88px) 24px;
        }
        .lp-hiw__inner { max-width: 1100px; margin: 0 auto; }
        .lp-hiw__label {
          font-size: 0.8rem;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--c-green, #0B5D3B);
          margin-bottom: 16px;
        }
        .lp-hiw__heading {
          font-size: clamp(1.6rem, 4vw, 2.4rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1.15;
          margin-bottom: 40px;
          color: var(--c-ink, #10231A);
        }
        .lp-hiw__steps {
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
        }
        @media (min-width: 600px) {
          .lp-hiw__steps { grid-template-columns: repeat(3, 1fr); }
        }
        .lp-step {
          background: var(--bg-surface, #fff);
          border-radius: 16px;
          padding: 28px 24px;
          position: relative;
          box-shadow: 0 2px 12px rgba(16,35,26,0.07);
        }
        .lp-step__icon {
          width: 48px;
          height: 48px;
          background: var(--c-green-lt, #EEF7F2);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--c-green, #0B5D3B);
          margin-bottom: 16px;
        }
        .lp-step__num {
          position: absolute;
          top: 20px;
          right: 20px;
          font-size: 2.5rem;
          font-weight: 800;
          color: var(--c-grey-lt, #E8EFEB);
          line-height: 1;
          pointer-events: none;
        }
        .lp-step__heading {
          font-size: 1.1rem;
          font-weight: 800;
          color: var(--c-ink, #10231A);
          margin-bottom: 8px;
        }
        .lp-step__body {
          font-size: 0.95rem;
          color: var(--text-muted, #2E4A3A);
          line-height: 1.6;
        }
      `}</style>

      <section id="how-it-works" className="lp-hiw" aria-labelledby="hiw-heading">
        <div className="lp-hiw__inner">
          <div className="lp-hiw__label" aria-hidden="true">How it works</div>
          <h2 className="lp-hiw__heading" id="hiw-heading">Three steps to moving.</h2>
          <div className="lp-hiw__steps">
            <Step
              number="1"
              icon={<MapPin size={22} />}
              heading="Enter your destination"
              body="Type any address or place in Nairobi. Penya uses your current location as the starting point, or you can set one manually."
            />
            <Step
              number="2"
              icon={<Route size={22} />}
              heading="Pick the best route"
              body="Penya fetches live traffic conditions and shows you available routes with their current travel time and any delays."
            />
            <Step
              number="3"
              icon={<Navigation size={22} />}
              heading="Start driving"
              body="Follow turn-by-turn voice instructions. Penya watches traffic and reroutes automatically if a faster path opens up."
            />
          </div>
        </div>
      </section>
    </>
  );
}

/* ── Footer ─────────────────────────────────────────────────────────────── */
function Footer() {
  return (
    <>
      <style>{`
        .lp-footer {
          background: var(--c-ink, #10231A);
          color: rgba(255,255,255,0.75);
          padding: clamp(40px, 6vw, 64px) 24px;
        }
        .lp-footer__inner {
          max-width: 1100px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1fr;
          gap: 36px;
        }
        @media (min-width: 600px) {
          .lp-footer__inner { grid-template-columns: 1fr 1fr; align-items: start; }
        }
        .lp-footer__brand {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #fff;
          font-weight: 800;
          font-size: 1.15rem;
          text-decoration: none;
          margin-bottom: 10px;
        }
        .lp-footer__slogan {
          font-size: 0.9rem;
          color: rgba(255,255,255,0.55);
          font-style: italic;
        }
        .lp-footer__links {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .lp-footer__links a {
          color: rgba(255,255,255,0.65);
          text-decoration: none;
          font-size: 0.9rem;
          font-weight: 600;
          transition: color 0.15s;
        }
        .lp-footer__links a:hover { color: #FFD23F; }
        .lp-footer__bottom {
          max-width: 1100px;
          margin: 32px auto 0;
          border-top: 1px solid rgba(255,255,255,0.1);
          padding-top: 20px;
          font-size: 0.82rem;
          color: rgba(255,255,255,0.4);
        }
      `}</style>

      <footer className="lp-footer" aria-label="Site footer">
        <div className="lp-footer__inner">
          <div>
            <a href="/" className="lp-footer__brand" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              <Logo size={28} />
              Penya
            </a>
            <p className="lp-footer__slogan">Penya through traffic.</p>
          </div>
          <nav aria-label="Footer navigation">
            <ul className="lp-footer__links" role="list">
              <li><a href="#hero"         onClick={(e) => { e.preventDefault(); scrollTo("hero"); }}>Home</a></li>
              <li><a href="#about"        onClick={(e) => { e.preventDefault(); scrollTo("about"); }}>About</a></li>
              <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo("how-it-works"); }}>How it works</a></li>
              <li><a href="#app" onClick={goToApp}>Start navigating</a></li>
            </ul>
          </nav>
        </div>
        <div className="lp-footer__bottom">
          Built and maintained by Apex Technologies
        </div>
      </footer>
    </>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Hero />
        <About />
        <HowItWorks />
      </main>
      <Footer />
    </div>
  );
}
