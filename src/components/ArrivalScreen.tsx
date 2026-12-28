/**
 * ArrivalScreen — shown when the driver reaches their destination.
 *
 * Design: Sokora admin/portal dark-panel style.
 *   - Navy background (#0b1220), matching Sokora's --admin-navy.
 *   - Stat cards styled like Sokora's portal stat cards (white/translucent).
 *   - Yellow (#FFD23F) Done button matching Penya's primary CTA.
 *   - Entry animation matching Sokora's hero-art-enter.
 */

import { CheckCircle2, Clock, Milestone, Timer } from "lucide-react";

interface ArrivalScreenProps {
  durationMs: number;
  distanceM:  number;
  arrivedAt:  number;
  onDone:     () => void;
}

function fmt(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 === 0 ? `${h} hr` : `${h} hr ${m % 60} min`;
}
function fmtDist(m: number) {
  return m < 950
    ? `${Math.max(10, Math.round(m / 10) * 10)} m`
    : `${(m / 1000).toFixed(1)} km`;
}
function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ArrivalScreen({ durationMs, distanceM, arrivedAt, onDone }: ArrivalScreenProps) {
  return (
    <>
      <style>{`
        .ar-shell {
          position: fixed;
          inset: 0;
          z-index: 200;
          background: #0b1220;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 28px;
          padding:
            calc(env(safe-area-inset-top, 0px) + 24px)
            24px
            calc(env(safe-area-inset-bottom, 0px) + 24px);
          font-family: 'Overpass', "Segoe UI", system-ui, sans-serif;
          animation: ar-enter 400ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        @keyframes ar-enter {
          from { opacity: 0; transform: scale(0.97) translateY(10px); }
          to   { opacity: 1; transform: none; }
        }

        /* Badge circle */
        .ar-badge {
          width: 76px; height: 76px;
          border-radius: 50%;
          background: rgba(255, 210, 63, 0.14);
          border: 1px solid rgba(255, 210, 63, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #FFD23F;
        }

        /* Heading */
        .ar-heading {
          font-size: clamp(1.75rem, 7vw, 2.5rem);
          font-weight: 700;
          letter-spacing: -0.025em;
          color: #fff;
          text-align: center;
          line-height: 1.1;
          margin: 0;
        }

        /* Stat list */
        .ar-stats {
          display: flex;
          flex-direction: column;
          gap: 10px;
          width: 100%;
          max-width: 340px;
        }

        /* Stat row — Sokora portal stat-card style on dark */
        .ar-stat {
          display: flex;
          align-items: center;
          gap: 14px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 12px;
          padding: 14px 16px;
          color: #fff;
        }
        .ar-stat__icon {
          flex-shrink: 0;
          width: 36px; height: 36px;
          border-radius: 10px;
          background: rgba(255, 210, 63, 0.12);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #FFD23F;
        }
        .ar-stat__label {
          font-size: 0.7rem;
          font-weight: 750;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: rgba(255, 255, 255, 0.5);
          margin-bottom: 3px;
        }
        .ar-stat__value {
          font-size: 1.15rem;
          font-weight: 800;
          line-height: 1;
          color: #fff;
          letter-spacing: -0.02em;
        }

        /* Done button — Sokora primary CTA style */
        .ar-done {
          width: 100%;
          max-width: 340px;
          min-height: 52px;
          border: 1px solid #FFD23F;
          border-radius: 9px;
          background: #FFD23F;
          color: #0b1220;
          font-family: inherit;
          font-size: 0.9375rem;
          font-weight: 750;
          cursor: pointer;
          transition: filter 150ms ease, transform 100ms ease;
        }
        .ar-done:hover  { filter: brightness(1.08); }
        .ar-done:active { transform: scale(0.98); }

        @media (prefers-reduced-motion: reduce) {
          .ar-shell { animation: none; }
          .ar-done  { transition: none; }
        }
      `}</style>

      <div className="ar-shell" role="main" aria-label="You have arrived">
        <div className="ar-badge" aria-hidden="true">
          <CheckCircle2 size={36} strokeWidth={2} />
        </div>

        <h1 className="ar-heading">You have arrived.</h1>

        <div className="ar-stats" aria-label="Trip summary">
          <div className="ar-stat">
            <span className="ar-stat__icon" aria-hidden="true"><Clock size={18} /></span>
            <div>
              <div className="ar-stat__label">Trip duration</div>
              <div className="ar-stat__value">{fmt(durationMs)}</div>
            </div>
          </div>
          <div className="ar-stat">
            <span className="ar-stat__icon" aria-hidden="true"><Milestone size={18} /></span>
            <div>
              <div className="ar-stat__label">Distance</div>
              <div className="ar-stat__value">{fmtDist(distanceM)}</div>
            </div>
          </div>
          <div className="ar-stat">
            <span className="ar-stat__icon" aria-hidden="true"><Timer size={18} /></span>
            <div>
              <div className="ar-stat__label">Arrived at</div>
              <div className="ar-stat__value">{fmtTime(arrivedAt)}</div>
            </div>
          </div>
        </div>

        <button className="ar-done" onClick={onDone}>
          Done
        </button>
      </div>
    </>
  );
}
