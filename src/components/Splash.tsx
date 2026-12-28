/**
 * Splash screen — shown while the map loads.
 *
 * Design: Sokora dark-first style.
 *   - Pure black background (#000), matching the hero.
 *   - White wordmark, yellow tagline.
 *   - Logo pulses in; wordmark slides up — same easing as hero entry animations.
 *   - Respects prefers-reduced-motion: no animation, still waits 1 s minimum.
 *   - Calls onDone() after the fade-out transition ends.
 *
 * Timing rules:
 *   - Visible for at least 1 s, at most 3 s.
 *   - If map is ready before 1 s, waits the remainder.
 *   - If map isn't ready by 3 s, fades out anyway.
 */

import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";

interface SplashProps {
  mapReady: boolean;
  onDone: () => void;
}

const MIN_MS  = 1000;
const MAX_MS  = 3000;
const FADE_MS = 400;

export default function Splash({ mapReady, onDone }: SplashProps) {
  const [visible, setVisible] = useState(true);
  const [gone,    setGone]    = useState(false);
  const startRef  = useRef(Date.now());
  const timerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function beginFade() {
      setVisible(false);
      timerRef.current = setTimeout(() => {
        setGone(true);
        onDone();
      }, FADE_MS + 50);
    }

    const hardCap = setTimeout(beginFade, MAX_MS);

    if (mapReady) {
      const elapsed   = Date.now() - startRef.current;
      const remaining = Math.max(0, MIN_MS - elapsed);
      timerRef.current = setTimeout(beginFade, remaining);
    }

    return () => {
      clearTimeout(hardCap);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady]);

  if (gone) return null;

  return (
    <>
      <style>{`
        /* ── Shell ── */
        .sp-shell {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: #000;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 24px;
          padding: env(safe-area-inset-top, 0px)
                   env(safe-area-inset-right, 0px)
                   env(safe-area-inset-bottom, 0px)
                   env(safe-area-inset-left, 0px);
          transition: opacity ${FADE_MS}ms ease;
          opacity: 1;
        }
        .sp-shell[data-hidden="true"] {
          opacity: 0;
          pointer-events: none;
        }

        /* ── Logo mark ── */
        @keyframes sp-logo-in {
          from { transform: scale(0.72); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
        .sp-logo {
          animation: sp-logo-in 600ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        /* ── Wordmark ── */
        @keyframes sp-text-in {
          from { transform: translateY(16px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        .sp-wordmark {
          text-align: center;
          animation: sp-text-in 760ms cubic-bezier(0.22, 1, 0.36, 1) 150ms both;
        }
        .sp-name {
          font-family: 'Overpass', "Segoe UI", system-ui, sans-serif;
          font-size: clamp(2.25rem, 9vw, 3rem);
          font-weight: 700;
          letter-spacing: -0.03em;
          color: #fff;
          line-height: 1;
        }
        .sp-tagline {
          font-family: 'Overpass', "Segoe UI", system-ui, sans-serif;
          font-size: clamp(0.875rem, 3.5vw, 1.05rem);
          font-weight: 400;
          color: #FFD23F;
          margin-top: 8px;
          letter-spacing: 0.01em;
        }

        /* ── Dot pulse loader ── */
        @keyframes sp-dot {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.3; }
          40%            { transform: scale(1);   opacity: 1;   }
        }
        .sp-dots {
          display: flex;
          gap: 8px;
          animation: sp-text-in 600ms cubic-bezier(0.22, 1, 0.36, 1) 320ms both;
        }
        .sp-dot {
          width: 7px; height: 7px;
          border-radius: 50%;
          background: rgba(255, 210, 63, 0.7);
          animation: sp-dot 1.4s ease-in-out infinite;
        }
        .sp-dot:nth-child(2) { animation-delay: 0.16s; }
        .sp-dot:nth-child(3) { animation-delay: 0.32s; }

        /* ── Reduced motion ── */
        @media (prefers-reduced-motion: reduce) {
          .sp-logo, .sp-wordmark, .sp-dots { animation: none; opacity: 1; transform: none; }
          .sp-dot  { animation: none; opacity: 0.6; }
          .sp-shell { transition: none; }
        }
      `}</style>

      <div
        className="sp-shell"
        data-hidden={String(!visible)}
        role="status"
        aria-label="Penya is loading"
      >
        <div className="sp-logo">
          <Logo size={88} />
        </div>

        <div className="sp-wordmark">
          <div className="sp-name">Penya</div>
          <div className="sp-tagline">Penya through traffic.</div>
        </div>

        <div className="sp-dots" aria-hidden="true">
          <div className="sp-dot" />
          <div className="sp-dot" />
          <div className="sp-dot" />
        </div>
      </div>
    </>
  );
}
