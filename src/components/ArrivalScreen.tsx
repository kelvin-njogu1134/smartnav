/**
 * ArrivalScreen — shown after the trip ends (destination reached).
 * Displays real trip data passed from App: duration, distance, arrival time.
 * "Done" resets the app back to the home/search state.
 */

import { CheckCircle2, Clock, Milestone, Timer } from "lucide-react";

interface ArrivalScreenProps {
  /** Total trip duration in milliseconds (from route.durationMillis). */
  durationMs: number;
  /** Total trip distance in metres. */
  distanceM: number;
  /** Wall-clock time when the trip ended (Date.now() snapshot). */
  arrivedAt: number;
  onDone: () => void;
}

function fmt(ms: number) {
  const totalMins = Math.round(ms / 60000);
  if (totalMins < 60) return `${totalMins} min`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

function fmtDist(m: number) {
  return m < 950
    ? `${Math.max(10, Math.round(m / 10) * 10)} m`
    : `${(m / 1000).toFixed(1)} km`;
}

function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ArrivalScreen({
  durationMs,
  distanceM,
  arrivedAt,
  onDone,
}: ArrivalScreenProps) {
  return (
    <>
      <style>{`
        .pn-arrival {
          position: fixed;
          inset: 0;
          z-index: 200;
          background: var(--c-green, #0B5D3B);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 32px;
          padding: calc(env(safe-area-inset-top) + 24px)
                   24px
                   calc(env(safe-area-inset-bottom) + 24px);
          font-family: 'Overpass', system-ui, sans-serif;
        }

        .pn-arrival__badge {
          width: 80px;
          height: 80px;
          background: rgba(255,255,255,0.15);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #FFD23F;
        }

        .pn-arrival__heading {
          font-size: clamp(1.8rem, 7vw, 2.6rem);
          font-weight: 800;
          color: #fff;
          text-align: center;
          line-height: 1.1;
          letter-spacing: -0.02em;
        }

        .pn-arrival__stats {
          display: flex;
          flex-direction: column;
          gap: 12px;
          width: 100%;
          max-width: 320px;
        }

        .pn-arrival__stat {
          display: flex;
          align-items: center;
          gap: 12px;
          background: rgba(255,255,255,0.12);
          border-radius: 14px;
          padding: 14px 16px;
          color: #fff;
        }

        .pn-arrival__stat-icon {
          flex-shrink: 0;
          color: #FFD23F;
        }

        .pn-arrival__stat-label {
          font-size: 0.78rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: rgba(255,255,255,0.65);
          margin-bottom: 2px;
        }

        .pn-arrival__stat-value {
          font-size: 1.2rem;
          font-weight: 800;
          line-height: 1;
        }

        .pn-arrival__done {
          background: #FFD23F;
          color: #10231A;
          font-family: inherit;
          font-size: 1.05rem;
          font-weight: 800;
          border: none;
          border-radius: 14px;
          padding: 0 36px;
          min-height: 56px;
          width: 100%;
          max-width: 320px;
          cursor: pointer;
          transition: background 0.15s, transform 0.1s;
        }
        .pn-arrival__done:hover  { background: #e6b800; }
        .pn-arrival__done:active { transform: scale(0.97); }

        @media (prefers-reduced-motion: reduce) {
          .pn-arrival__done { transition: none; }
        }
      `}</style>

      <div className="pn-arrival" role="main" aria-label="You have arrived">
        <div className="pn-arrival__badge" aria-hidden="true">
          <CheckCircle2 size={40} strokeWidth={2} />
        </div>

        <h1 className="pn-arrival__heading">You have arrived.</h1>

        <div className="pn-arrival__stats" aria-label="Trip summary">
          <div className="pn-arrival__stat">
            <span className="pn-arrival__stat-icon" aria-hidden="true">
              <Clock size={22} />
            </span>
            <div>
              <div className="pn-arrival__stat-label">Trip duration</div>
              <div className="pn-arrival__stat-value">{fmt(durationMs)}</div>
            </div>
          </div>

          <div className="pn-arrival__stat">
            <span className="pn-arrival__stat-icon" aria-hidden="true">
              <Milestone size={22} />
            </span>
            <div>
              <div className="pn-arrival__stat-label">Distance</div>
              <div className="pn-arrival__stat-value">{fmtDist(distanceM)}</div>
            </div>
          </div>

          <div className="pn-arrival__stat">
            <span className="pn-arrival__stat-icon" aria-hidden="true">
              <Timer size={22} />
            </span>
            <div>
              <div className="pn-arrival__stat-label">Arrived at</div>
              <div className="pn-arrival__stat-value">{fmtTime(arrivedAt)}</div>
            </div>
          </div>
        </div>

        <button className="pn-arrival__done" onClick={onDone}>
          Done
        </button>
      </div>
    </>
  );
}
