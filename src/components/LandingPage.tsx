/**
 * Penya landing page — Sokora UI design system.
 *
 * All class names come from src/tokens.css; no inline <style> blocks.
 * Scroll reveal: IntersectionObserver adds `is-visible` to .reveal elements
 * once <html> has the `js-anim` class (applied on mount).
 */

import { useState, useEffect, useRef } from "react";
import { Menu, X, MapPin, Route, Navigation, Zap, Shield, Clock } from "lucide-react";
import Logo from "./Logo";

/* ── Helpers ────────────────────────────────────────────────────────────── */

function goToApp(e: React.MouseEvent) {
  e.preventDefault();
  window.location.hash = "#app";
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

/* ── Scroll-reveal hook ─────────────────────────────────────────────────── */

function useScrollReveal() {
  useEffect(() => {
    document.documentElement.classList.add("js-anim");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/* ── Road illustration (hero frame 1 content) ───────────────────────────── */

function RoadSVG() {
  return (
    <svg viewBox="0 0 280 310" fill="none" xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true" style={{ width: "100%", height: "100%" }}>
      {/* Night sky */}
      <rect width="280" height="310" fill="#0b1220" />
      {/* Stars */}
      <circle cx="40" cy="30" r="1.2" fill="#fff" opacity="0.6" />
      <circle cx="120" cy="18" r="1" fill="#fff" opacity="0.5" />
      <circle cx="200" cy="40" r="1.5" fill="#fff" opacity="0.4" />
      <circle cx="250" cy="20" r="1" fill="#fff" opacity="0.6" />
      <circle cx="80" cy="55" r="0.8" fill="#fff" opacity="0.4" />
      {/* Buildings silhouette */}
      <rect x="0"   y="130" width="60"  height="180" fill="#152030" />
      <rect x="0"   y="110" width="40"  height="200" fill="#1a2a3e" />
      <rect x="210" y="140" width="70"  height="170" fill="#152030" />
      <rect x="230" y="120" width="50"  height="190" fill="#1a2a3e" />
      {/* Windows */}
      {[0,1,2,3].map(r => [0,1].map(c => (
        <rect key={`w1-${r}-${c}`} x={8 + c*16} y={120 + r*22} width="10" height="14"
          fill="#FFD23F" opacity={Math.random() > 0.4 ? 0.8 : 0.1} />
      )))}
      {[0,1,2,3].map(r => [0,1].map(c => (
        <rect key={`w2-${r}-${c}`} x={232 + c*16} y={128 + r*22} width="10" height="14"
          fill="#FFD23F" opacity={Math.random() > 0.4 ? 0.8 : 0.1} />
      )))}
      {/* Road */}
      <path d="M 90 310 L 140 180 L 190 310 Z" fill="#1e2d3d" />
      <line x1="90" y1="310" x2="140" y2="180" stroke="#FFD23F" strokeWidth="1.5" strokeDasharray="10 8" opacity="0.6" />
      <line x1="190" y1="310" x2="140" y2="180" stroke="#FFD23F" strokeWidth="1.5" strokeDasharray="10 8" opacity="0.6" />
      <line x1="140" y1="310" x2="140" y2="180" stroke="#FFD23F" strokeWidth="2" strokeDasharray="12 9" opacity="0.5" />
      {/* Traffic glow */}
      <circle cx="140" cy="186" r="8" fill="#0B5D3B" opacity="0.9" />
      <circle cx="140" cy="186" r="4" fill="#FFD23F" />
    </svg>
  );
}

function CityNightSVG() {
  return (
    <svg viewBox="0 0 240 400" fill="none" xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true" style={{ width: "100%", height: "100%" }}>
      {/* Deep night sky */}
      <rect width="240" height="400" fill="#040d1a" />
      {/* Moon */}
      <circle cx="190" cy="40" r="22" fill="#1a2a3e" />
      <circle cx="200" cy="34" r="18" fill="#f0e8c8" opacity="0.9" />
      {/* Stars */}
      {[[30,25],[70,45],[150,20],[210,70],[20,80],[120,55]].map(([x,y], i) => (
        <circle key={i} cx={x} cy={y} r={0.9+i*0.1} fill="#fff" opacity={0.3+i*0.07} />
      ))}
      {/* Background tower */}
      <rect x="80"  y="80"  width="80"  height="320" fill="#0b1726" />
      <rect x="90"  y="60"  width="60"  height="340" fill="#0e1e30" />
      {/* Foreground building left */}
      <rect x="0"   y="160" width="90"  height="240" fill="#091422" />
      <rect x="0"   y="140" width="70"  height="260" fill="#0c1b2b" />
      {/* Foreground building right */}
      <rect x="150" y="150" width="90"  height="250" fill="#091422" />
      <rect x="170" y="130" width="70"  height="270" fill="#0c1b2b" />
      {/* Windows — tower */}
      {[0,1,2,3,4,5,6].map(r => [0,1,2].map(c => (
        <rect key={`t-${r}-${c}`} x={96 + c*17} y={80 + r*28} width="11" height="17"
          fill="#FFD23F" opacity={[0.9,0.1,0.8,0.1,0.9,0.1,0.8][r]} />
      )))}
      {/* Windows — left bldg */}
      {[0,1,2].map(r => [0,1].map(c => (
        <rect key={`l-${r}-${c}`} x={8 + c*20} y={160 + r*34} width="13" height="20"
          fill="#FFD23F" opacity={[0.8,0.2,0.9][r]} />
      )))}
      {/* Windows — right bldg */}
      {[0,1,2].map(r => [0,1].map(c => (
        <rect key={`r-${r}-${c}`} x={160 + c*20} y={158 + r*34} width="13" height="20"
          fill="#FFD23F" opacity={[0.2,0.9,0.1][r]} />
      )))}
      {/* Street at bottom */}
      <rect x="0" y="360" width="240" height="40" fill="#06111e" />
      {/* Street lights */}
      <line x1="40"  y1="300" x2="40"  y2="360" stroke="#2a3d52" strokeWidth="3" />
      <circle cx="40"  cy="298" r="6" fill="#FFD23F" opacity="0.9" />
      <line x1="200" y1="300" x2="200" y2="360" stroke="#2a3d52" strokeWidth="3" />
      <circle cx="200" cy="298" r="6" fill="#FFD23F" opacity="0.9" />
      {/* Green route pin */}
      <circle cx="120" cy="340" r="10" fill="#0B5D3B" />
      <circle cx="120" cy="340" r="5" fill="#FFD23F" />
    </svg>
  );
}

/* ── Navbar ─────────────────────────────────────────────────────────────── */

function Navbar() {
  const [menuOpen, setMenuOpen]   = useState(false);
  const [scrolled, setScrolled]   = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock body scroll when drawer is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);

  return (
    <>
      <header
        className={`sk-nav${scrolled || menuOpen ? " sk-nav--solid" : ""}`}
        role="banner"
      >
        {/* Brand */}
        <a
          href="/"
          className="sk-nav__brand"
          onClick={(e) => { e.preventDefault(); scrollToId("hero"); close(); }}
          aria-label="Penya home"
        >
          <Logo size={30} />
          Penya
        </a>

        {/* Desktop nav links */}
        <ul className="sk-nav__links" role="list">
          <li>
            <a href="#about" className="sk-nav__link"
              onClick={(e) => { e.preventDefault(); scrollToId("about"); }}>
              About
            </a>
          </li>
          <li>
            <a href="#how-it-works" className="sk-nav__link"
              onClick={(e) => { e.preventDefault(); scrollToId("how-it-works"); }}>
              How it works
            </a>
          </li>
        </ul>

        {/* Desktop CTA */}
        <div className="sk-nav__actions">
          <a href="#app" className="sk-nav__cta" onClick={goToApp}>
            <Navigation size={15} aria-hidden="true" />
            Start
          </a>
        </div>

        {/* Mobile hamburger */}
        <button
          className="sk-nav__hamburger"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="sk-nav-drawer"
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* Mobile drawer */}
      <nav
        id="sk-nav-drawer"
        className="sk-nav__drawer"
        data-open={String(menuOpen)}
        aria-label="Mobile navigation"
      >
        <a href="#about" className="sk-nav__drawer-link"
          onClick={(e) => { e.preventDefault(); scrollToId("about"); close(); }}>
          About
        </a>
        <a href="#how-it-works" className="sk-nav__drawer-link"
          onClick={(e) => { e.preventDefault(); scrollToId("how-it-works"); close(); }}>
          How it works
        </a>
        <a href="#app" className="sk-nav__drawer-cta" onClick={(e) => { goToApp(e); close(); }}>
          <Navigation size={16} aria-hidden="true" />
          Start navigating
        </a>
      </nav>
    </>
  );
}

/* ── Hero ───────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section id="hero" className="sk-hero" aria-labelledby="hero-h1">
      <div className="sk-hero__spacer" aria-hidden="true" />

      <div className="sk-hero__body">
        {/* Text column */}
        <div>
          <span className="sk-hero__eyebrow">Navigation for Nairobi</span>

          <h1 className="sk-hero__h1" id="hero-h1">
            Penya <em>through<br />traffic.</em>
          </h1>

          <p className="sk-hero__sub">
            Live traffic data. Turn-by-turn voice guidance. Alternative routes
            compared in real time — built for drivers in Nairobi.
          </p>

          <ul className="sk-hero__features" aria-label="Key features">
            <li className="sk-hero__feature">
              <span className="sk-hero__feature-dot" aria-hidden="true" />
              Compares routes using live Nairobi traffic
            </li>
            <li className="sk-hero__feature">
              <span className="sk-hero__feature-dot" aria-hidden="true" />
              Turn-by-turn voice instructions
            </li>
            <li className="sk-hero__feature">
              <span className="sk-hero__feature-dot" aria-hidden="true" />
              Reroutes automatically when traffic changes
            </li>
            <li className="sk-hero__feature">
              <span className="sk-hero__feature-dot" aria-hidden="true" />
              No account or app install needed
            </li>
          </ul>

          <a href="#app" className="sk-hero__cta" onClick={goToApp}>
            <Navigation size={18} aria-hidden="true" />
            Start navigating
          </a>
        </div>

        {/* Art column */}
        <div className="sk-hero__art" aria-hidden="true">
          <div className="sk-hero__frames">
            {/* Frame 1 — road-at-night illustration */}
            <div className="sk-hero__frame sk-hero__frame--1">
              <RoadSVG />
            </div>
            {/* Frame 2 — city-at-night illustration */}
            <div className="sk-hero__frame sk-hero__frame--2">
              <CityNightSVG />
            </div>
            {/* Floating stat card */}
            <div className="sk-hero__card">
              <div className="sk-hero__card-icon">
                <Navigation size={20} />
              </div>
              <div>
                <div className="sk-hero__card-stat">Free</div>
                <div className="sk-hero__card-label">No account needed</div>
              </div>
            </div>
          </div>

          {/* Dot grids */}
          <div className="sk-decor-dots sk-decor-dots--white" />
          <div className="sk-decor-dots sk-decor-dots--yellow" />
          <div className="sk-decor-dots sk-decor-dots--green" />

          {/* Blobs */}
          <div className="sk-decor-blob sk-decor-blob--a" />
          <div className="sk-decor-blob sk-decor-blob--b" />
        </div>
      </div>
    </section>
  );
}

/* ── Wave transition ─────────────────────────────────────────────────────── */

function Wave() {
  return (
    <div className="sk-wave" aria-hidden="true">
      <svg viewBox="0 0 1600 200" preserveAspectRatio="none">
        <path
          d="M0 0H1600V122C1320 153 1080 169 800 154C500 138 245 83 0 96V0Z"
          fill="#000"
        />
      </svg>
    </div>
  );
}

/* ── About ───────────────────────────────────────────────────────────────── */

interface ValueCardProps {
  icon: React.ReactNode;
  title: string;
  text: string;
  delay?: number;
}

function ValueCard({ icon, title, text, delay = 0 }: ValueCardProps) {
  return (
    <div
      className="sk-value-card reveal reveal--up"
      style={{ "--delay": `${delay}ms` } as React.CSSProperties}
    >
      <div className="sk-value-card__icon" aria-hidden="true">{icon}</div>
      <div className="sk-value-card__title">{title}</div>
      <p className="sk-value-card__text">{text}</p>
    </div>
  );
}

function About() {
  return (
    <section id="about" className="sk-about" aria-labelledby="about-h2">
      <div className="sk-about__dot-grid" aria-hidden="true" />

      <div className="sk-about__inner">
        {/* Text column */}
        <div>
          <span className="sk-about__kicker reveal reveal--left">About Penya</span>
          <h2 className="sk-about__h2 reveal reveal--left" id="about-h2"
            style={{ "--delay": "80ms" } as React.CSSProperties}>
            Built for Nairobi drivers.
          </h2>
          <div className="sk-about__body reveal reveal--left"
            style={{ "--delay": "160ms" } as React.CSSProperties}>
            <p>
              Penya is a free, browser-based navigation tool made for people who
              drive in Nairobi. It uses live traffic data to compare alternative
              routes, picks the fastest one, and walks you through each turn with
              voice instructions.
            </p>
            <p>
              No account needed. No app to install. Open it in any modern browser,
              enter your destination, and go.
            </p>
          </div>
        </div>

        {/* Value cards */}
        <div className="sk-about__values">
          <ValueCard icon={<Zap size={20} />}    title="Live traffic"   text="Routes use real-time Nairobi traffic data, not estimates."  delay={0}   />
          <ValueCard icon={<Route size={20} />}   title="Alternatives"   text="See every available route at once, ranked by travel time."  delay={80}  />
          <ValueCard icon={<Clock size={20} />}   title="Rerouting"      text="If traffic changes mid-journey, Penya finds a faster path." delay={160} />
          <ValueCard icon={<Shield size={20} />}  title="No account"     text="Open the browser and start — nothing to sign up for."       delay={240} />
          <ValueCard icon={<MapPin size={20} />}  title="Nairobi-first"  text="Region-restricted to Kenya for faster, relevant results."   delay={320} />
          <ValueCard icon={<Navigation size={20} />} title="Voice guidance" text="Spoken turn instructions so your eyes stay on the road."  delay={400} />
        </div>
      </div>
    </section>
  );
}

/* ── How it works ─────────────────────────────────────────────────────────── */

interface StepProps {
  number: string;
  icon: React.ReactNode;
  heading: string;
  body: string;
  delay?: number;
}

function Step({ number, icon, heading, body, delay = 0 }: StepProps) {
  return (
    <div
      className="sk-step reveal reveal--up"
      style={{ "--delay": `${delay}ms` } as React.CSSProperties}
    >
      <div className="sk-step__num" aria-hidden="true">{number}</div>
      <div className="sk-step__icon" aria-hidden="true">{icon}</div>
      <h3 className="sk-step__heading">{heading}</h3>
      <p className="sk-step__body">{body}</p>
    </div>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="sk-hiw" aria-labelledby="hiw-h2">
      <div className="sk-hiw__inner">
        <span className="sk-hiw__eyebrow reveal reveal--fade">How it works</span>
        <h2 className="sk-hiw__h2 reveal reveal--up" id="hiw-h2">Three steps to moving.</h2>
        <div className="sk-hiw__h2-accent reveal reveal--fade"
          style={{ "--delay": "100ms" } as React.CSSProperties} aria-hidden="true" />

        <div className="sk-hiw__steps">
          <Step number="1" icon={<MapPin size={20} />}      delay={0}
            heading="Enter your destination"
            body="Type any address or place in Nairobi. Penya uses your current location as the starting point, or you can set one manually." />
          <Step number="2" icon={<Route size={20} />}       delay={100}
            heading="Pick the best route"
            body="Penya fetches live traffic conditions and shows you available routes with their current travel time and any delays." />
          <Step number="3" icon={<Navigation size={20} />}  delay={200}
            heading="Start driving"
            body="Follow turn-by-turn voice instructions. Penya watches traffic and reroutes automatically if a faster path opens up." />
        </div>
      </div>
    </section>
  );
}

/* ── Footer ──────────────────────────────────────────────────────────────── */

function Footer() {
  const divRef = useRef<HTMLDivElement>(null);

  // The footer divider uses a special scaleX scroll-reveal handled by the
  // global IntersectionObserver in useScrollReveal().
  return (
    <footer className="sk-footer" aria-label="Site footer">
      <div className="sk-footer__inner">
        {/* Brand column */}
        <div>
          <a href="/"
            className="sk-footer__brand reveal reveal--left"
            onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <Logo size={28} />
            Penya
          </a>
          <p className="sk-footer__slogan reveal reveal--left"
            style={{ "--delay": "80ms" } as React.CSSProperties}>
            Penya through traffic.
          </p>
        </div>

        {/* Nav column */}
        <nav aria-label="Footer navigation" className="reveal reveal--right">
          <div className="sk-footer__nav-heading">Navigation</div>
          <ul className="sk-footer__links" role="list">
            <li><a href="#hero"          className="sk-footer__link" onClick={(e) => { e.preventDefault(); scrollToId("hero"); }}>Home</a></li>
            <li><a href="#about"         className="sk-footer__link" onClick={(e) => { e.preventDefault(); scrollToId("about"); }}>About</a></li>
            <li><a href="#how-it-works"  className="sk-footer__link" onClick={(e) => { e.preventDefault(); scrollToId("how-it-works"); }}>How it works</a></li>
            <li><a href="#app"           className="sk-footer__link" onClick={goToApp}>Start navigating</a></li>
          </ul>
        </nav>
      </div>

      {/* Animated divider */}
      <div className="sk-footer__divider" ref={divRef}>
        <div className="sk-footer__divider-line reveal" />
      </div>

      <p className="sk-footer__copy reveal reveal--fade"
        style={{ "--delay": "120ms" } as React.CSSProperties}>
        Built and maintained by Apex Technologies
      </p>
    </footer>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  useScrollReveal();

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Hero />
        <Wave />
        <About />
        <HowItWorks />
      </main>
      <Footer />
    </div>
  );
}
