/**
 * TrafficTab — live traffic map with route comparison.
 *
 * Autocomplete: uses usePlaceAutocomplete (session tokens, debounce, cache).
 * No PlaceAutocompleteElement web component.
 * Tap-to-set-destination available for both fields; mandatory fallback when quota is hit.
 */

/// <reference types="google.maps" />
import { useEffect, useRef, useState, useCallback } from "react";
import { importLibrary } from "@googlemaps/js-api-loader";
import { LocateFixed, ArrowLeft, AlertTriangle, WifiOff, Ban, MapPinOff, MapPin } from "lucide-react";
import PlaceInput from "./PlaceInput";
import { usePlaceAutocomplete } from "../hooks/usePlaceAutocomplete";

/* ── Types ──────────────────────────────────────────────────────────────── */

type LL = google.maps.LatLngLiteral;

interface RouteResult {
  polylines: google.maps.Polyline[];
  labelMarker: google.maps.marker.AdvancedMarkerElement;
  durationMs: number;
  distanceM: number;
  staticDurationMs: number;
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

const ll = (p: any): LL => new google.maps.LatLng(p).toJSON();

function fmtMins(ms: number) {
  const m = Math.max(1, Math.round(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60 ? (m % 60) + " min" : ""}`.trim();
}

function fmtDist(m: number) {
  return m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
}

function midpoint(path: LL[]): LL {
  return path[Math.floor(path.length / 2)] ?? path[0];
}

function classifyErr(err: unknown): { heading: string; hint: string; icon: React.ReactNode } {
  const msg = String((err as any)?.message ?? err).toLowerCase();
  if (msg.includes("429") || msg.includes("quota") || msg.includes("exceeded") || msg.includes("resource_exhausted"))
    return { heading: "Daily request limit reached.", hint: "The free quota for this key has been used up. Try again after midnight (EAT).", icon: <Ban size={18} /> };
  if (msg.includes("invalidkey") || msg.includes("api key") || msg.includes("not authorized"))
    return { heading: "API key problem.", hint: "Check VITE_MAPS_KEY in your .env file.", icon: <Ban size={18} /> };
  if (msg.includes("network") || msg.includes("failed to fetch"))
    return { heading: "No internet connection.", hint: "Connect to mobile data or Wi-Fi, then try again.", icon: <WifiOff size={18} /> };
  if (msg.includes("zero_results") || msg.includes("no route") || msg.includes("not_found"))
    return { heading: "No driving route found.", hint: "Check the destination. Some areas may not have a driveable route.", icon: <AlertTriangle size={18} /> };
  return { heading: "Could not load the map.", hint: "Check your API key and internet connection, then reload.", icon: <WifiOff size={18} /> };
}

const ROUTE_COLORS = ["#0B5D3B", "#5B8FA8", "#8A6BBE"];
const ROUTE_WEIGHT = [8, 5, 5];

/* ── Tap field: "from" or "to" or null ─────────────────────────────────── */
type TapTarget = "from" | "to" | null;

/* ── Component ──────────────────────────────────────────────────────────── */

export default function TrafficTab() {
  const mapBox = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const routesRef   = useRef<RouteResult[]>([]);
  const startMarker = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const endMarker   = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const tapMarker   = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);

  const [mapReady,   setMapReady]   = useState(false);
  const [screen,     setScreen]     = useState<"search" | "map">("search");
  const [from,       setFrom]       = useState<LL | null>(null);
  const [to,         setTo]         = useState<LL | null>(null);
  const [busy,       setBusy]       = useState(false);
  const [locating,   setLocating]   = useState(false);
  const [error,      setError]      = useState<{ heading: string; hint: string; icon: React.ReactNode } | null>(null);
  const [picked,     setPicked]     = useState(0);
  const [routeInfos, setRouteInfos] = useState<{ durationMs: number; distanceM: number; staticMs: number }[]>([]);

  // tap-to-set
  const [tapTarget, setTapTarget] = useState<TapTarget>(null);
  const [tapPoint,  setTapPoint]  = useState<LL | null>(null);
  const [tapLabel,  setTapLabel]  = useState("");

  /* ── Autocomplete hooks ───────────────────────────────────────────────── */
  const fromAc = usePlaceAutocomplete({
    onSelect: (loc, name) => { setFrom(loc); setFromConfirmed(name); setError(null); },
  });
  const toAc = usePlaceAutocomplete({
    onSelect: (loc, name) => { setTo(loc); setToConfirmed(name); setError(null); },
  });

  // Confirmed display labels (separate from the hook's internal label for clarity)
  const [fromConfirmed, setFromConfirmed] = useState("");
  const [toConfirmed,   setToConfirmed]   = useState("");

  const quotaHit = fromAc.quotaHit || toAc.quotaHit;

  /* ── Map init ─────────────────────────────────────────────────────────── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { Map, TrafficLayer, RenderingType } = await importLibrary("maps");
      await importLibrary("marker");

      if (cancelled) return;

      mapRef.current = new Map(mapBox.current!, {
        center: { lat: -1.2864, lng: 36.8172 },
        zoom: 12,
        mapId: "DEMO_MAP_ID",
        renderingType: RenderingType.VECTOR,
        disableDefaultUI: true,
        gestureHandling: "greedy",
      });

      new TrafficLayer().setMap(mapRef.current);
      setMapReady(true);

      // Map tap — sets whichever field is in tap mode
      mapRef.current.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        const pt = e.latLng.toJSON();
        setTapPoint(pt);
        setTapLabel(`${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}`);
        // If no tap target is active yet, default to "to"
        setTapTarget((prev) => prev ?? "to");
      });
    })().catch((err) => {
      if (!cancelled) setError(classifyErr(err));
    });
    return () => { cancelled = true; };
  }, []);

  /* ── Manage preview marker while tapping ─────────────────────────────── */
  useEffect(() => {
    if (!mapRef.current) return;
    if (tapMarker.current) { tapMarker.current.map = null; tapMarker.current = null; }
    if (!tapPoint || !tapTarget) return;

    importLibrary("marker").then(({ AdvancedMarkerElement }: any) => {
      const el = document.createElement("div");
      el.style.cssText = `
        width:28px;height:28px;border-radius:50%;
        background:${tapTarget === "from" ? "#0B5D3B" : "#D93025"};
        border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);
      `;
      tapMarker.current = new AdvancedMarkerElement({
        map: mapRef.current,
        position: tapPoint,
        content: el,
      });
    });
  }, [tapPoint, tapTarget]);

  /* ── Clear routes ─────────────────────────────────────────────────────── */
  const clearRoutes = useCallback(() => {
    routesRef.current.forEach((r) => {
      r.polylines.forEach((p) => p.setMap(null));
      r.labelMarker.map = null;
    });
    routesRef.current = [];
    if (startMarker.current) { startMarker.current.map = null; startMarker.current = null; }
    if (endMarker.current)   { endMarker.current.map   = null; endMarker.current   = null; }
    setRouteInfos([]);
    setPicked(0);
  }, []);

  /* ── Draw routes ──────────────────────────────────────────────────────── */
  const drawRoutes = useCallback(async (origin: LL, dest: LL) => {
    if (!mapRef.current) return;
    clearRoutes();
    setBusy(true);
    setError(null);

    try {
      const { Route }                 = await importLibrary("routes");
      const { AdvancedMarkerElement } = await importLibrary("marker");

      const res = await Route.computeRoutes({
        origin, destination: dest,
        travelMode: "DRIVING",
        routingPreference: "TRAFFIC_AWARE_OPTIMAL",
        computeAlternativeRoutes: true,
        extraComputations: ["TRAFFIC_ON_POLYLINE"],
        fields: ["path", "speedPaths", "legs", "distanceMeters", "durationMillis",
                 "staticDurationMillis", "description", "viewport"],
      });

      const raw = [...(res.routes ?? [])].sort(
        (a, b) => (a.durationMillis ?? 0) - (b.durationMillis ?? 0)
      );

      if (!raw.length) {
        setError({ heading: "No driving route found.", hint: "Check the destination. Some areas may not have a driveable route.", icon: <AlertTriangle size={18} /> });
        setBusy(false);
        return;
      }

      const mkPin = (pos: LL, color: string, label: string) => {
        const el = document.createElement("div");
        el.style.cssText = `width:34px;height:34px;border-radius:50% 50% 50% 0;
          background:${color};transform:rotate(-45deg);border:3px solid #fff;
          box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;`;
        const inner = document.createElement("span");
        inner.style.cssText = "transform:rotate(45deg);font-size:13px;font-weight:800;color:#fff;font-family:'Overpass',sans-serif;";
        inner.textContent = label;
        el.appendChild(inner);
        return new AdvancedMarkerElement({ map: mapRef.current, position: pos, content: el });
      };
      startMarker.current = mkPin(origin, "#0B5D3B", "A");
      endMarker.current   = mkPin(dest,   "#D93025", "B");

      const built: RouteResult[] = [];
      const infos: { durationMs: number; distanceM: number; staticMs: number }[] = [];

      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        const color  = ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1];
        const weight = ROUTE_WEIGHT[i] ?? 5;

        const polylines = r.createPolylines({
          polylineOptions: { strokeColor: color, strokeWeight: weight, strokeOpacity: i === 0 ? 1 : 0.6, zIndex: raw.length - i },
        });
        polylines.forEach((p) => {
          p.addListener("click", () => selectRoute(i));
          p.setMap(mapRef.current);
        });

        const path  = (r.path ?? []).map(ll);
        const mid   = midpoint(path);
        const dMs   = r.durationMillis ?? 0;
        const delay = Math.round(((r.durationMillis ?? 0) - (r.staticDurationMillis ?? 0)) / 60000);

        const labelEl = document.createElement("div");
        labelEl.className = "tt-route-label";
        labelEl.dataset.index = String(i);
        labelEl.innerHTML = `
          <span class="tt-route-label__time">${fmtMins(dMs)}</span>
          ${delay > 0 ? `<span class="tt-route-label__delay">+${delay} min</span>` : ""}
        `;
        labelEl.addEventListener("click", () => selectRoute(i));

        const lm = new AdvancedMarkerElement({ map: mapRef.current, position: mid, content: labelEl });

        built.push({ polylines, labelMarker: lm, durationMs: dMs, distanceM: r.distanceMeters ?? 0, staticDurationMs: r.staticDurationMillis ?? 0 });
        infos.push({ durationMs: dMs, distanceM: r.distanceMeters ?? 0, staticMs: r.staticDurationMillis ?? 0 });
      }

      routesRef.current = built;
      setRouteInfos(infos);
      setPicked(0);
      applyPickedStyle(0, built);

      if (raw[0]?.viewport) {
        mapRef.current.fitBounds(raw[0].viewport, { top: 60, bottom: 60, left: 40, right: 40 });
      }

      setScreen("map");
    } catch (err) {
      setError(classifyErr(err));
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearRoutes]);

  function applyPickedStyle(idx: number, routes: RouteResult[]) {
    routes.forEach((r, i) => {
      const color   = i === idx ? ROUTE_COLORS[0] : (ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1]);
      const opacity = i === idx ? 1 : 0.45;
      const weight  = i === idx ? 8 : 5;
      r.polylines.forEach((p) =>
        p.setOptions({ strokeColor: color, strokeOpacity: opacity, strokeWeight: weight, zIndex: i === idx ? 99 : routes.length - i })
      );
      const el = r.labelMarker.content as HTMLElement;
      if (el) el.dataset.selected = String(i === idx);
    });
  }

  function selectRoute(idx: number) {
    setPicked(idx);
    applyPickedStyle(idx, routesRef.current);
  }

  /* ── Use my location ──────────────────────────────────────────────────── */
  function handleUseMyLocation() {
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setFrom(loc);
        setFromConfirmed("My location");
        fromAc.setLabel("My location");
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setError({
          heading: err.code === err.TIMEOUT ? "Could not get your location." : "Location access denied.",
          hint: err.code === err.TIMEOUT
            ? "GPS timed out. Move to an open area or type a starting point."
            : 'Allow location in your browser settings, or type a starting point in "Starting point".',
          icon: <MapPinOff size={18} />,
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  /* ── Confirm tap ──────────────────────────────────────────────────────── */
  function handleConfirmTap() {
    if (!tapPoint || !tapTarget) return;
    if (tapTarget === "from") {
      setFrom(tapPoint);
      setFromConfirmed(tapLabel);
      fromAc.setLabel(tapLabel);
    } else {
      setTo(tapPoint);
      setToConfirmed(tapLabel);
      toAc.setLabel(tapLabel);
    }
    if (tapMarker.current) { tapMarker.current.map = null; tapMarker.current = null; }
    setTapTarget(null);
    setTapPoint(null);
    setTapLabel("");
    setError(null);
  }

  function handleCancelTap() {
    if (tapMarker.current) { tapMarker.current.map = null; tapMarker.current = null; }
    setTapTarget(null);
    setTapPoint(null);
    setTapLabel("");
  }

  /* ── Show route ───────────────────────────────────────────────────────── */
  async function handleShowRoute() {
    if (!to) {
      setError({ heading: "Enter a destination.", hint: "Type an address, or tap the map to place a destination pin.", icon: <AlertTriangle size={18} /> });
      return;
    }
    let origin = from;
    if (!origin) {
      setBusy(true);
      setError(null);
      try {
        origin = await new Promise<LL>((ok, fail) =>
          navigator.geolocation.getCurrentPosition(
            (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
            fail,
            { enableHighAccuracy: true, timeout: 10000 }
          )
        );
        setFrom(origin);
        setFromConfirmed("My location");
        fromAc.setLabel("My location");
      } catch (err: any) {
        setBusy(false);
        setError({
          heading: err.code === 1 ? "Location access denied." : "Could not get your location.",
          hint: err.code === 1
            ? 'Allow location in browser settings, or tap the map to set a starting point.'
            : "GPS timed out. Tap the map to set a starting point instead.",
          icon: <MapPinOff size={18} />,
        });
        return;
      }
    }
    await drawRoutes(origin, to);
  }

  function handleBack() {
    clearRoutes();
    setScreen("search");
    setError(null);
  }

  /* ── Render ───────────────────────────────────────────────────────────── */

  const isMap = screen === "map";
  const isTapping = !!tapTarget;

  return (
    <>
      <style>{`
        .tt-shell {
          position: relative; width: 100%; height: 100%;
          display: flex; flex-direction: column;
          background: var(--bg-page); overflow: hidden;
        }
        .tt-map {
          position: absolute; inset: 0;
          top: calc(-1 * env(safe-area-inset-top, 0px));
          bottom: calc(-1 * env(safe-area-inset-bottom, 0px));
          z-index: 0;
        }
        .tt-panel {
          position: relative; z-index: 10;
          background: var(--bg-surface);
          box-shadow: 0 2px 16px rgba(16,35,26,0.10);
          padding: 16px; display: flex; flex-direction: column; gap: 10px;
        }
        @media (min-width: 768px) {
          .tt-panel {
            position: absolute; top: 0; left: 0;
            width: 360px; height: 100%; overflow-y: auto;
            box-shadow: 4px 0 24px rgba(16,35,26,0.12);
            padding: calc(16px + env(safe-area-inset-top,0px)) 16px
                     calc(16px + env(safe-area-inset-bottom,0px));
          }
          .tt-map { left: 360px; }
        }
        @media (max-width: 767px) {
          .tt-panel[data-hidden="true"] { display: none; }
        }
        .tt-panel__heading {
          font-size: 1.1rem; font-weight: 800; color: var(--text-primary);
          display: flex; align-items: center; gap: 8px; padding-bottom: 4px;
        }
        .tt-panel__heading-dot {
          width: 10px; height: 10px; border-radius: 50%;
          background: var(--c-green); display: inline-block; flex-shrink: 0;
        }
        .tt-field { display: flex; flex-direction: column; gap: 4px; }
        .tt-field__label {
          font-size: 0.75rem; font-weight: 700; text-transform: uppercase;
          letter-spacing: 0.08em; color: var(--text-muted); padding-left: 2px;
        }
        .tt-loc-btn {
          display: flex; align-items: center; gap: 8px;
          background: var(--c-green-lt); color: var(--c-green); border: none;
          border-radius: 10px; padding: 0 14px; min-height: 48px; width: 100%;
          text-align: left; font-family: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer;
        }
        .tt-loc-btn:hover    { filter: brightness(0.96); }
        .tt-loc-btn:disabled { opacity: 0.55; cursor: not-allowed; }
        .tt-divider { height: 1px; background: var(--border); margin: 2px 0; }
        .tt-submit {
          display: flex; align-items: center; justify-content: center; gap: 8px;
          background: var(--c-yellow); color: var(--c-ink); font-family: inherit;
          font-size: 1rem; font-weight: 800; border: none; border-radius: 12px;
          padding: 0 20px; min-height: 52px; width: 100%; cursor: pointer;
          transition: background 0.15s; margin-top: 4px;
        }
        .tt-submit:hover    { background: var(--c-yellow-dk); }
        .tt-submit:disabled { opacity: 0.5; cursor: not-allowed; }
        .tt-error {
          display: flex; align-items: flex-start; gap: 10px;
          background: var(--bg-error); border: 1.5px solid var(--border-error);
          border-radius: 12px; padding: 12px 14px; font-size: 0.88rem;
          line-height: 1.5; color: var(--text-primary);
        }
        .tt-error__icon  { flex-shrink: 0; margin-top: 1px; color: var(--c-red); }
        .tt-error__body strong { display: block; font-weight: 700; margin-bottom: 2px; }
        .tt-tap-bar {
          display: flex; flex-direction: column; gap: 8px;
          background: var(--c-green-lt); border-radius: 10px; padding: 10px 12px;
          font-size: 0.88rem;
        }
        .tt-tap-bar__label {
          display: flex; align-items: center; gap: 6px;
          font-weight: 600; color: var(--c-green);
        }
        .tt-tap-bar__actions { display: flex; gap: 8px; }
        .tt-tap-btn {
          flex: 1; display: flex; align-items: center; justify-content: center;
          gap: 6px; background: var(--bg-surface); color: var(--text-primary);
          border: 1.5px solid var(--border); font-family: inherit; font-size: 0.88rem;
          font-weight: 600; border-radius: 10px; padding: 0 12px; min-height: 44px;
          cursor: pointer;
        }
        .tt-tap-btn--confirm {
          background: var(--c-green); color: #fff; border-color: var(--c-green);
        }
        .tt-tap-hint {
          font-size: 0.78rem; color: var(--text-muted); font-style: italic;
        }
        .tt-route-strip { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
        .tt-route-row {
          display: flex; align-items: center; gap: 10px; padding: 12px 14px;
          border-radius: 12px; border: 2px solid var(--border);
          background: var(--bg-surface); cursor: pointer; transition: border-color 0.15s, background 0.15s;
          font-size: 0.88rem;
        }
        .tt-route-row:hover               { border-color: var(--c-green); }
        .tt-route-row[data-picked="true"] { border-color: var(--c-green); background: var(--c-green-lt); }
        .tt-route-row__dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
        .tt-route-row__time { font-size: 1.1rem; font-weight: 800; color: var(--text-primary); white-space: nowrap; }
        .tt-route-row__meta { color: var(--text-muted); font-size: 0.82rem; }
        .tt-route-row__delay { color: var(--c-red); font-weight: 700; margin-left: auto; white-space: nowrap; }
        .tt-route-row__clear { color: var(--c-green); font-weight: 700; margin-left: auto; white-space: nowrap; font-size: 0.82rem; }
        .tt-back-btn {
          position: absolute; top: calc(14px + env(safe-area-inset-top, 0px)); left: 14px;
          z-index: 20; display: flex; align-items: center; gap: 6px;
          background: var(--bg-surface); color: var(--text-primary); border: none;
          border-radius: 10px; padding: 0 14px; min-height: 48px; font-family: inherit;
          font-size: 0.9rem; font-weight: 700; cursor: pointer;
          box-shadow: 0 2px 12px rgba(16,35,26,0.22);
        }
        .tt-back-btn:hover { background: var(--c-green-lt); }
        @media (min-width: 768px) { .tt-back-btn { display: none; } }
        .tt-mobile-strip {
          position: absolute; bottom: 0; left: 0; right: 0; z-index: 20;
          background: var(--bg-surface); border-radius: 20px 20px 0 0;
          box-shadow: 0 -4px 20px rgba(16,35,26,0.14);
          padding: 8px 16px calc(48px + env(safe-area-inset-bottom, 0px));
          max-height: 42dvh; overflow-y: auto;
        }
        .tt-mobile-strip::before {
          content: ''; display: block; width: 36px; height: 4px;
          background: var(--border); border-radius: 2px; margin: 0 auto 12px;
        }
        @media (min-width: 768px) { .tt-mobile-strip { display: none; } }
        .tt-route-label {
          background: var(--bg-surface); border-radius: 8px; padding: 5px 10px;
          box-shadow: 0 2px 8px rgba(16,35,26,0.22); display: flex; align-items: center;
          gap: 5px; cursor: pointer; border: 2px solid transparent;
          font-family: 'Overpass', system-ui, sans-serif; transition: border-color 0.15s;
          pointer-events: auto; white-space: nowrap;
        }
        .tt-route-label[data-selected="true"] { border-color: var(--c-green); background: var(--c-green-lt); }
        .tt-route-label__time { font-size: 0.88rem; font-weight: 800; color: var(--text-primary); }
        .tt-route-label__delay { font-size: 0.75rem; font-weight: 700; color: var(--c-red); }
        .tt-legend {
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
          font-size: 0.75rem; font-weight: 600; color: var(--text-muted); padding: 6px 0 2px;
        }
        .tt-legend__item { display: flex; align-items: center; gap: 4px; }
        .tt-legend__swatch { width: 24px; height: 5px; border-radius: 3px; }
        @keyframes tt-spin { to { transform: rotate(360deg); } }
        .tt-spinner {
          width: 20px; height: 20px; border: 3px solid var(--border);
          border-top-color: var(--c-green); border-radius: 50%;
          animation: tt-spin 0.7s linear infinite; flex-shrink: 0;
        }
        @media (prefers-reduced-motion: reduce) {
          .tt-spinner { animation: none; opacity: 0.5; }
          .tt-submit, .tt-loc-btn, .tt-route-row, .tt-back-btn, .tt-tap-btn { transition: none; }
        }
      `}</style>

      <div className="tt-shell">
        <div className="tt-map" ref={mapBox} />

        {/* ── Search / info panel ──────────────────────────────────────── */}
        <div className="tt-panel" data-hidden={String(isMap)}>
          <div className="tt-panel__heading">
            <span className="tt-panel__heading-dot" aria-hidden="true" />
            Live traffic map
          </div>

          {/* From field */}
          <div className="tt-field">
            <div className="tt-field__label">Starting point</div>
            {!isTapping && (
              <PlaceInput ac={fromAc} placeholder="Starting point" id="tt-from"
                confirmedHint={fromConfirmed && fromAc.label === "" ? fromConfirmed : undefined} />
            )}
            {isTapping && tapTarget === "from" && (
              <div style={{ fontSize: "0.82rem", color: "var(--c-green)", fontWeight: 600 }}>
                Tap the map to set starting point
              </div>
            )}
          </div>

          {/* Use my location */}
          {!isTapping && (
            <button className="tt-loc-btn" onClick={handleUseMyLocation}
              disabled={locating || !mapReady} type="button"
              aria-label="Use my current location as starting point">
              <LocateFixed size={18} aria-hidden="true" />
              {locating ? "Getting location…" : "Use my location"}
            </button>
          )}

          <div className="tt-divider" />

          {/* To field */}
          <div className="tt-field">
            <div className="tt-field__label">Destination</div>
            {!isTapping && !quotaHit && (
              <PlaceInput ac={toAc} placeholder="Destination" id="tt-to"
                confirmedHint={toConfirmed && toAc.label === "" ? toConfirmed : undefined} />
            )}
            {/* Quota hit — replace text field with tap instruction */}
            {quotaHit && !isTapping && (
              <div className="tt-error" style={{ background: "var(--bg-warn)", borderColor: "var(--border-warn)" }} role="alert">
                <span className="tt-error__icon" style={{ color: "var(--icon-warn)" }} aria-hidden="true"><MapPin size={18} /></span>
                <div className="tt-error__body">
                  <strong>Search limit reached for today.</strong>
                  <span>Tap the map to choose your destination.</span>
                </div>
              </div>
            )}
            {isTapping && tapTarget === "to" && (
              <div style={{ fontSize: "0.82rem", color: "var(--c-red)", fontWeight: 600 }}>
                Tap the map to set destination
              </div>
            )}
          </div>

          {/* Tap-to-set confirm bar */}
          {isTapping && (
            <div className="tt-tap-bar" role="status">
              <div className="tt-tap-bar__label">
                <MapPin size={15} aria-hidden="true" />
                {tapPoint ? tapLabel : `Tap the map to set ${tapTarget === "from" ? "starting point" : "destination"}`}
              </div>
              {tapPoint && (
                <div className="tt-tap-bar__actions">
                  <button className="tt-tap-btn" type="button" onClick={handleCancelTap}>Cancel</button>
                  <button className="tt-tap-btn tt-tap-btn--confirm" type="button" onClick={handleConfirmTap}>
                    Confirm
                  </button>
                </div>
              )}
              {!tapPoint && (
                <div className="tt-tap-hint">Pan or zoom the map, then tap a location.</div>
              )}
            </div>
          )}

          {/* Tap-to-set trigger buttons (quota or manual) */}
          {!isTapping && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => { setTapTarget("from"); setTapPoint(null); setTapLabel(""); }}
                style={{
                  flex: 1, minHeight: 40, background: "none", border: "1.5px solid var(--border)",
                  borderRadius: 8, fontSize: "0.78rem", fontWeight: 600, color: "var(--text-muted)",
                  cursor: "pointer", fontFamily: "inherit", padding: "0 8px",
                }}
                aria-label="Tap the map to set starting point"
              >
                📍 Tap map for start
              </button>
              <button
                type="button"
                onClick={() => { setTapTarget("to"); setTapPoint(null); setTapLabel(""); }}
                style={{
                  flex: 1, minHeight: 40, background: "none", border: "1.5px solid var(--border)",
                  borderRadius: 8, fontSize: "0.78rem", fontWeight: 600, color: "var(--text-muted)",
                  cursor: "pointer", fontFamily: "inherit", padding: "0 8px",
                }}
                aria-label="Tap the map to set destination"
              >
                📍 Tap map for end
              </button>
            </div>
          )}

          {/* Error */}
          {error && !isTapping && (
            <div className="tt-error" role="alert">
              <span className="tt-error__icon" aria-hidden="true">{error.icon}</span>
              <div className="tt-error__body">
                <strong>{error.heading}</strong>
                <span>{error.hint}</span>
              </div>
            </div>
          )}

          {/* Traffic legend */}
          <div className="tt-legend" aria-label="Traffic colour key">
            <div className="tt-legend__item"><div className="tt-legend__swatch" style={{ background: "#00AA55" }} />Clear</div>
            <div className="tt-legend__item"><div className="tt-legend__swatch" style={{ background: "#FF8C00" }} />Slow</div>
            <div className="tt-legend__item"><div className="tt-legend__swatch" style={{ background: "#CC0000" }} />Heavy</div>
          </div>

          {/* Submit */}
          {!isTapping && (
            <button className="tt-submit" onClick={handleShowRoute} disabled={busy || !mapReady} type="button">
              {busy
                ? <><div className="tt-spinner" aria-hidden="true" /> Checking traffic…</>
                : "Show route"
              }
            </button>
          )}

          {/* Route list (desktop panel) */}
          {routeInfos.length > 0 && !isTapping && (
            <>
              <div className="tt-divider" style={{ marginTop: 8 }} />
              <RouteList infos={routeInfos} picked={picked} onPick={selectRoute} />
            </>
          )}
        </div>

        {/* ── Floating back button (mobile map view) ───────────────────── */}
        {isMap && !isTapping && (
          <button className="tt-back-btn" onClick={handleBack} type="button" aria-label="Back to search">
            <ArrowLeft size={18} aria-hidden="true" /> Change locations
          </button>
        )}

        {/* ── Mobile bottom sheet ──────────────────────────────────────── */}
        {isMap && routeInfos.length > 0 && !isTapping && (
          <div className="tt-mobile-strip">
            <RouteList infos={routeInfos} picked={picked} onPick={selectRoute} />
          </div>
        )}

        {/* Mobile error overlay while in map view */}
        {isMap && error && !isTapping && (
          <div style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top,0px))", right: 14, left: 72, zIndex: 20 }}>
            <div className="tt-error" role="alert">
              <span className="tt-error__icon" aria-hidden="true">{error.icon}</span>
              <div className="tt-error__body"><strong>{error.heading}</strong></div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/* ── Route list sub-component ───────────────────────────────────────────── */
interface RouteListProps {
  infos: { durationMs: number; distanceM: number; staticMs: number }[];
  picked: number;
  onPick: (i: number) => void;
}
function RouteList({ infos, picked, onPick }: RouteListProps) {
  return (
    <div className="tt-route-strip" role="list" aria-label="Route options">
      {infos.map((r, i) => {
        const delay = Math.round((r.durationMs - r.staticMs) / 60000);
        return (
          <div key={i} className="tt-route-row" data-picked={String(i === picked)}
            role="listitem" onClick={() => onPick(i)} tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && onPick(i)}
            aria-label={`Route ${i + 1}: ${fmtMins(r.durationMs)}${delay > 0 ? `, ${delay} min delay` : ""}`}
          >
            <span className="tt-route-row__dot"
              style={{ background: ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1] }}
              aria-hidden="true" />
            <div>
              <div className="tt-route-row__time">{fmtMins(r.durationMs)}</div>
              <div className="tt-route-row__meta">{fmtDist(r.distanceM)}{i === 0 ? " · Fastest" : ""}</div>
            </div>
            {delay > 0
              ? <span className="tt-route-row__delay">+{delay} min traffic</span>
              : <span className="tt-route-row__clear">No delay</span>
            }
          </div>
        );
      })}
    </div>
  );
}
