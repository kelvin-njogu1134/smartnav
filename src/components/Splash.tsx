/**
 * Splash screen — shown while the map loads.
 *
 * Rules:
 * - Visible for at least 1 s, at most 3 s.
 * - If the map signals ready before 1 s, we wait the remainder.
 * - If the map isn't ready by 3 s we fade out anyway (handles load failure).
 * - Respects prefers-reduced-motion: skips animation, still waits the full 1 s.
 * - Calls onDone() after the fade-out transition ends.
 */

import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";

interface SplashProps {
  /** True once the map is initialised (or has failed — either way we can proceed). */
  mapReady: boolean;
  onDone: () => void;
}

const MIN_MS = 1000;
const MAX_MS = 3000;
const FADE_MS = 400; // fade-out duration in ms

export default function Splash({ mapReady, onDone }: SplashProps) {
  // "visible" drives opacity; "gone" removes the element from the DOM.
  const [visible, setVisible] = useState(true);
  const [gone, setGone] = useState(false);
  const startRef = useRef(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Trigger the fade-out, respecting the min/max window.
    function beginFade() {
      setVisible(false);
      // Remove from DOM after the CSS transition finishes.
      timerRef.current = setTimeout(() => {
        setGone(true);
        onDone();
      }, FADE_MS + 50); // small buffer so the transition truly finishes
    }

    // Hard cap at MAX_MS regardless of map state.
    const hardCap = setTimeout(beginFade, MAX_MS);

    if (mapReady) {
      const elapsed = Date.now() - startRef.current;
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
        .penya-splash {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
          background: var(--c-green, #0B5D3B);
          padding: env(safe-area-inset-top, 0) env(safe-area-inset-right, 0)
                   env(safe-area-inset-bottom, 0) env(safe-area-inset-left, 0);
          transition: opacity ${FADE_MS}ms ease;
          opacity: 1;
        }
        .penya-splash[data-hidden="true"] {
          opacity: 0;
          pointer-events: none;
        }

        /* Logo pulse on entry */
        @keyframes penya-logo-in {
          from { transform: scale(0.7); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
        @keyframes penya-text-in {
          from { transform: translateY(14px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }

        .penya-splash__logo {
          animation: penya-logo-in 0.5s cubic-bezier(0.34,1.56,0.64,1) both;
        }
        .penya-splash__wordmark {
          animation: penya-text-in 0.45s ease 0.15s both;
          text-align: center;
        }
        .penya-splash__name {
          font-family: 'Overpass', system-ui, sans-serif;
          font-weight: 800;
          font-size: clamp(2.5rem, 10vw, 3.5rem);
          color: #FFFFFF;
          letter-spacing: -0.02em;
          line-height: 1;
        }
        .penya-splash__tagline {
          font-family: 'Overpass', system-ui, sans-serif;
          font-weight: 400;
          font-size: clamp(0.9rem, 3.5vw, 1.1rem);
          color: #FFD23F;
          margin-top: 6px;
          letter-spacing: 0.01em;
        }

        /* Reduced motion: no animation, just show/hide */
        @media (prefers-reduced-motion: reduce) {
          .penya-splash__logo,
          .penya-splash__wordmark {
            animation: none;
          }
          .penya-splash {
            transition: none;
          }
        }
      `}</style>

      <div className="penya-splash" data-hidden={String(!visible)} role="status" aria-label="Penya is loading">
        <div className="penya-splash__logo">
          <Logo size={96} />
        </div>
        <div className="penya-splash__wordmark">
          <div className="penya-splash__name">Penya</div>
          <div className="penya-splash__tagline">Penya through traffic.</div>
        </div>
      </div>
    </>
  );
}
