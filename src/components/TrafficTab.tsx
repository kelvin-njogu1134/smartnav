/**
 * TrafficTab — live traffic map with route comparison.
 *
 * Uses the Google Maps JS API (already initialised by App.tsx via setOptions).
 * Shares VITE_MAPS_KEY; adds zero extra API surface beyond what the nav tab uses.
 *
 * Screens:
 *   "search"  — two autocomplete fields + "Show route" button
 *   "map"     — full-screen map (mobile: hides all chrome except back button)
 *
 * Alternative routes are shown as colour-coded polylines with floating
 * AdvancedMarkerElement labels showing traffic-adjusted travel time.
 */

/// <reference types="google.maps" />
import { useEffect, useRef, useState, useCallback } from "react";
import { importLibrary } from "@googlemaps/js-api-loader";
import { LocateFixed, ArrowLeft, AlertTriangle, WifiOff, Ban, MapPinOff } from "lucide-react";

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

/** Approximate midpoint along a polyline path (by index, not arc-length). */
function midpoint(path: LL[]): LL {
  const mid = path[Math.floor(path.length / 2)];
  return mid ?? path[0];
}

/** Classify an error string into a user-facing message + hint pair. */
function classifyErr(err: unknown): { heading: string; hint: string; icon: React.ReactNode } {
  const msg = String(err).toLowerCase();
  if (msg.includes("quota") || msg.includes("exceeded"))
    return { heading: "Daily request limit reached.", hint: "The free quota for this key has been used up. Try again after midnight (EAT).", icon: <Ban size={18} /> };
  if (msg.includes("invalidkey") || msg.includes("api key") || msg.includes("not authorized"))
    return { heading: "API key problem.", hint: "Check VITE_MAPS_KEY in your .env file.", icon: <Ban size={18} /> };
  if (msg.includes("network") || msg.includes("failed to fetch"))
    return { heading: "No internet connection.", hint: "Connect to mobile data or Wi-Fi, then try again.", icon: <WifiOff size={18} /> };
  if (msg.includes("zero_results") || msg.includes("no route") || msg.includes("not_found"))
    return { heading: "No driving route found.", hint: "Check the destination. Some areas may not have a driveable route.", icon: <AlertTriangle size={18} /> };
  return { heading: "Could not load the map.", hint: "Check your API key and internet connection, then reload.", icon: <WifiOff size={18} /> };
}

/* ── Route colours ──────────────────────────────────────────────────────── */
// Index 0 = selected (darkest green), 1+ = alternatives (grey-blue)
const ROUTE_COLORS = ["#0B5D3B", "#5B8FA8", "#8A6BBE"];
const ROUTE_WEIGHT = [8, 5, 5];

/* ── Component ──────────────────────────────────────────────────────────── */

export default function TrafficTab() {
  /* DOM refs */
  const mapBox    = useRef<HTMLDivElement>(null);
  const fromBoxEl = useRef<HTMLDivElement>(null);
  const toBoxEl   = useRef<HTMLDivElement>(null);

  /* Google Maps refs */
  const mapRef        = useRef<google.maps.Map | null>(null);
  const trafficRef    = useRef<google.maps.TrafficLayer | null>(null);
  const routesRef     = useRef<RouteResult[]>([]);
  const startMarker   = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const endMarker     = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);

  /* State */
  const [mapReady,   setMapReady]   = useState(false);
  const [screen,     setScreen]     = useState<"search" | "map">("search");
  const [from,       setFrom]       = useState<LL | null>(null);
  const [to,         setTo]         = useState<LL | null>(null);
  const [fromLabel,  setFromLabel]  = useState("");
  const [_toLabel,   setToLabel]    = useState("");
  const [busy,       setBusy]       = useState(false);
  const [locating,   setLocating]   = useState(false);
  const [error,      setError]      = useState<{ heading: string; hint: string; icon: React.ReactNode } | null>(null);
  const [picked,     setPicked]     = useState(0);
  const [routeInfos, setRouteInfos] = useState<{ durationMs: number; distanceM: number; staticMs: number }[]>([]);

  /* ── Initialise map ───────────────────────────────────────────────────── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { Map, TrafficLayer, RenderingType } = await importLibrary("maps");
      const { PlaceAutocompleteElement }         = await importLibrary("places");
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

      trafficRef.current = new TrafficLayer();
      trafficRef.current.setMap(mapRef.current);

      setMapReady(true);

      /* Wire up autocomplete inputs */
      const wire = (
        box: HTMLDivElement,
        placeholder: string,
        onSelect: (loc: LL, label: string) => void
      ) => {
        const input = new PlaceAutocompleteElement({ includedRegionCodes: ["ke"] });
        input.setAttribute("placeholder", placeholder);
        input.addEventListener("gmp-select", async (e: any) => {
          const place = e.placePrediction.toPlace();
          await place.fetchFields({ fields: ["location", "displayName"] });
          onSelect(ll(place.location), place.displayName ?? "");
          setError(null);
        });
        box.replaceChildren(input);
      };

      wire(fromBoxEl.current!, "Starting point", (loc, label) => { setFrom(loc); setFromLabel(label); });
      wire(toBoxEl.current!,   "Destination",    (loc, label) => { setTo(loc);   setToLabel(label);   });
    })().catch((err) => {
      if (!cancelled) setError(classifyErr(err));
    });
    return () => { cancelled = true; };
  }, []);

  /* ── Clear route overlays ─────────────────────────────────────────────── */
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
      const { Route }               = await importLibrary("routes");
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

      /* Place start / end markers */
      const mkPin = (pos: LL, color: string, label: string) => {
        const el = document.createElement("div");
        el.style.cssText = `
          width:34px;height:34px;border-radius:50% 50% 50% 0;
          background:${color};transform:rotate(-45deg);
          border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);
          display:flex;align-items:center;justify-content:center;
        `;
        const inner = document.createElement("span");
        inner.style.cssText = "transform:rotate(45deg);font-size:13px;font-weight:800;color:#fff;font-family:'Overpass',sans-serif;";
        inner.textContent = label;
        el.appendChild(inner);
        return new AdvancedMarkerElement({ map: mapRef.current, position: pos, content: el });
      };
      startMarker.current = mkPin(origin, "#0B5D3B", "A");
      endMarker.current   = mkPin(dest,   "#D93025", "B");

      /* Render each route */
      const built: RouteResult[] = [];
      const infos: { durationMs: number; distanceM: number; staticMs: number }[] = [];

      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        const color  = ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1];
        const weight = ROUTE_WEIGHT[i] ?? 5;

        /* Traffic-coloured polylines */
        const polylines = r.createPolylines({
          polylineOptions: { strokeColor: color, strokeWeight: weight, strokeOpacity: i === 0 ? 1 : 0.6, zIndex: raw.length - i },
        });
        polylines.forEach((p) => {
          p.addListener("click", () => selectRoute(i));
          p.setMap(mapRef.current);
        });

        /* Travel time label at midpoint */
        const path = (r.path ?? []).map(ll);
        const mid  = midpoint(path);
        const dMs  = r.durationMillis ?? 0;
        const delay = Math.round(((r.durationMillis ?? 0) - (r.staticDurationMillis ?? 0)) / 60000);

        const labelEl = document.createElement("div");
        labelEl.className = "tt-route-label";
        labelEl.dataset.index = String(i);
        labelEl.innerHTML = `
          <span class="tt-route-label__time">${fmtMins(dMs)}</span>
          ${delay > 0 ? `<span class="tt-route-label__delay">+${delay} min</span>` : ""}
        `;
        labelEl.addEventListener("click", () => selectRoute(i));

        const lm = new AdvancedMarkerElement({
          map: mapRef.current,
          position: mid,
          content: labelEl,
        });

        built.push({
          polylines,
          labelMarker: lm,
          durationMs: dMs,
          distanceM: r.distanceMeters ?? 0,
          staticDurationMs: r.staticDurationMillis ?? 0,
        });
        infos.push({ durationMs: dMs, distanceM: r.distanceMeters ?? 0, staticMs: r.staticDurationMillis ?? 0 });
      }

      routesRef.current = built;
      setRouteInfos(infos);
      setPicked(0);
      applyPickedStyle(0, built);

      /* Fit bounds */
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

  /* ── Apply visual selection to route index ────────────────────────────── */
  function applyPickedStyle(idx: number, routes: RouteResult[]) {
    routes.forEach((r, i) => {
      const color  = i === idx ? (ROUTE_COLORS[0]) : (ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1]);
      const opacity = i === idx ? 1 : 0.45;
      const weight  = i === idx ? 8 : 5;
      r.polylines.forEach((p) =>
        p.setOptions({ strokeColor: color, strokeOpacity: opacity, strokeWeight: weight, zIndex: i === idx ? 99 : routes.length - i })
      );
      /* Update label selected state */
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
        setFrom({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setFromLabel("My location");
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

  /* ── Show route button ────────────────────────────────────────────────── */
  async function handleShowRoute() {
    if (!to) {
      setError({ heading: "Enter a destination.", hint: "Type an address or place in the Destination field.", icon: <AlertTriangle size={18} /> });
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
        setFromLabel("My location");
      } catch (err: any) {
        setBusy(false);
        setError({
          heading: err.code === 1 ? "Location access denied." : "Could not get your location.",
          hint: err.code === 1
            ? 'Allow location in browser settings, or type a starting point in "Starting point".'
            : "GPS timed out. Type a starting point instead.",
          icon: <MapPinOff size={18} />,
        });
        return;
      }
    }
    await drawRoutes(origin, to);
  }

  /* ── Back from map view ───────────────────────────────────────────────── */
  function handleBack() {
    clearRoutes();
    setScreen("search");
    setError(null);
  }

  /* ── Render ───────────────────────────────────────────────────────────── */

  const isMap = screen === "map";

  return (
    <>
      {/* ── Styles (scoped by .tt- prefix) ─────────────────────────────── */}
      <style>{`
        /* ── Shell ──────────────────────────────────────────────────────── */
        .tt-shell {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          background: var(--bg-page);
          overflow: hidden;
        }

        /* ── Map canvas ─────────────────────────────────────────────────── */
        .tt-map {
          position: absolute;
          inset: 0;
          top: calc(-1 * env(safe-area-inset-top, 0px));
          bottom: calc(-1 * env(safe-area-inset-bottom, 0px));
          z-index: 0;
        }

        /* ── Search panel ───────────────────────────────────────────────── */
        .tt-panel {
          position: relative;
          z-index: 10;
          background: var(--bg-surface);
          box-shadow: 0 2px 16px rgba(16,35,26,0.10);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          /* On desktop, panel is a fixed left column */
        }
        @media (min-width: 768px) {
          .tt-panel {
            position: absolute;
            top: 0; left: 0;
            width: 360px;
            height: 100%;
            overflow-y: auto;
            box-shadow: 4px 0 24px rgba(16,35,26,0.12);
            padding: calc(16px + env(safe-area-inset-top,0px)) 16px
                     calc(16px + env(safe-area-inset-bottom,0px));
          }
          .tt-map { left: 360px; }
        }
        /* Mobile: hide panel when map is showing */
        @media (max-width: 767px) {
          .tt-panel[data-hidden="true"] { display: none; }
        }

        /* ── Panel heading ──────────────────────────────────────────────── */
        .tt-panel__heading {
          font-size: 1.1rem;
          font-weight: 800;
          color: var(--text-primary);
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 4px;
        }
        .tt-panel__heading-dot {
          width: 10px; height: 10px;
          border-radius: 50%;
          background: var(--c-green);
          display: inline-block;
          flex-shrink: 0;
        }

        /* ── Autocomplete field wrapper ─────────────────────────────────── */
        .tt-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .tt-field__label {
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--text-muted);
          padding-left: 2px;
        }
        .tt-field gmp-place-autocomplete {
          width: 100%;
          color-scheme: light;
          border-radius: 10px;
          overflow: hidden;
        }

        /* ── Location button ────────────────────────────────────────────── */
        .tt-loc-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--c-green-lt);
          color: var(--c-green);
          border: none;
          border-radius: 10px;
          padding: 0 14px;
          min-height: 48px;
          width: 100%;
          text-align: left;
          font-family: inherit;
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
        }
        .tt-loc-btn:hover    { filter: brightness(0.96); }
        .tt-loc-btn:disabled { opacity: 0.55; cursor: not-allowed; }

        /* ── Divider ────────────────────────────────────────────────────── */
        .tt-divider {
          height: 1px;
          background: var(--border);
          margin: 2px 0;
        }

        /* ── Show route button ──────────────────────────────────────────── */
        .tt-submit {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: var(--c-yellow);
          color: var(--c-ink);
          font-family: inherit;
          font-size: 1rem;
          font-weight: 800;
          border: none;
          border-radius: 12px;
          padding: 0 20px;
          min-height: 52px;
          width: 100%;
          cursor: pointer;
          transition: background 0.15s;
          margin-top: 4px;
        }
        .tt-submit:hover    { background: var(--c-yellow-dk); }
        .tt-submit:disabled { opacity: 0.5; cursor: not-allowed; }

        /* ── Error banner ───────────────────────────────────────────────── */
        .tt-error {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          background: var(--bg-error);
          border: 1.5px solid var(--border-error);
          border-radius: 12px;
          padding: 12px 14px;
          font-size: 0.88rem;
          line-height: 1.5;
          color: var(--text-primary);
        }
        .tt-error__icon  { flex-shrink: 0; margin-top: 1px; color: var(--c-red); }
        .tt-error__body strong { display: block; font-weight: 700; margin-bottom: 2px; }

        /* ── Route info strip (desktop panel / mobile overlay) ─────────── */
        .tt-route-strip {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-top: 4px;
        }
        .tt-route-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          border-radius: 12px;
          border: 2px solid var(--border);
          background: var(--bg-surface);
          cursor: pointer;
          transition: border-color 0.15s, background 0.15s;
          font-size: 0.88rem;
        }
        .tt-route-row:hover                { border-color: var(--c-green); }
        .tt-route-row[data-picked="true"]  {
          border-color: var(--c-green);
          background: var(--c-green-lt);
        }
        .tt-route-row__dot {
          width: 12px; height: 12px; border-radius: 50%;
          flex-shrink: 0;
        }
        .tt-route-row__time {
          font-size: 1.1rem;
          font-weight: 800;
          color: var(--text-primary);
          white-space: nowrap;
        }
        .tt-route-row__meta {
          color: var(--text-muted);
          font-size: 0.82rem;
        }
        .tt-route-row__delay {
          color: var(--c-red);
          font-weight: 700;
          margin-left: auto;
          white-space: nowrap;
        }
        .tt-route-row__clear {
          color: var(--c-green);
          font-weight: 700;
          margin-left: auto;
          white-space: nowrap;
          font-size: 0.82rem;
        }

        /* ── Floating back button (mobile map view) ─────────────────────── */
        .tt-back-btn {
          position: absolute;
          top: calc(14px + env(safe-area-inset-top, 0px));
          left: 14px;
          z-index: 20;
          display: flex;
          align-items: center;
          gap: 6px;
          background: var(--bg-surface);
          color: var(--text-primary);
          border: none;
          border-radius: 10px;
          padding: 0 14px;
          min-height: 48px;
          font-family: inherit;
          font-size: 0.9rem;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 2px 12px rgba(16,35,26,0.22);
        }
        .tt-back-btn:hover { background: var(--c-green-lt); }
        /* On desktop the panel is always visible; hide the floating back btn */
        @media (min-width: 768px) { .tt-back-btn { display: none; } }

        /* ── Mobile route info strip overlay ────────────────────────────── */
        /*
         * Shown as a bottom sheet overlay over the map on mobile.
         * On desktop this content lives inside the panel.
         */
        .tt-mobile-strip {
          position: absolute;
          bottom: 0; left: 0; right: 0;
          z-index: 20;
          background: var(--bg-surface);
          border-radius: 20px 20px 0 0;
          box-shadow: 0 -4px 20px rgba(16,35,26,0.14);
          padding: 8px 16px calc(48px + env(safe-area-inset-bottom, 0px));
          max-height: 42dvh;
          overflow-y: auto;
        }
        .tt-mobile-strip::before {
          content: '';
          display: block;
          width: 36px; height: 4px;
          background: var(--border);
          border-radius: 2px;
          margin: 0 auto 12px;
        }
        @media (min-width: 768px) { .tt-mobile-strip { display: none; } }

        /* ── Route label overlays on the map ────────────────────────────── */
        .tt-route-label {
          background: var(--bg-surface);
          border-radius: 8px;
          padding: 5px 10px;
          box-shadow: 0 2px 8px rgba(16,35,26,0.22);
          display: flex;
          align-items: center;
          gap: 5px;
          cursor: pointer;
          border: 2px solid transparent;
          font-family: 'Overpass', system-ui, sans-serif;
          transition: border-color 0.15s;
          pointer-events: auto;
          white-space: nowrap;
        }
        .tt-route-label[data-selected="true"] {
          border-color: var(--c-green);
          background: var(--c-green-lt);
        }
        .tt-route-label__time {
          font-size: 0.88rem;
          font-weight: 800;
          color: var(--text-primary);
        }
        .tt-route-label__delay {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--c-red);
        }

        /* ── Traffic legend ─────────────────────────────────────────────── */
        .tt-legend {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-muted);
          padding: 6px 0 2px;
        }
        .tt-legend__item {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .tt-legend__swatch {
          width: 24px; height: 5px;
          border-radius: 3px;
        }

        /* ── Loading spinner ────────────────────────────────────────────── */
        @keyframes tt-spin {
          to { transform: rotate(360deg); }
        }
        .tt-spinner {
          width: 20px; height: 20px;
          border: 3px solid var(--border);
          border-top-color: var(--c-green);
          border-radius: 50%;
          animation: tt-spin 0.7s linear infinite;
          flex-shrink: 0;
        }
        @media (prefers-reduced-motion: reduce) {
          .tt-spinner { animation: none; opacity: 0.5; }
          .tt-submit, .tt-loc-btn, .tt-route-row, .tt-back-btn { transition: none; }
        }
      `}</style>

      <div className="tt-shell">
        {/* ── Map canvas (always mounted so Google Maps stays attached) ─── */}
        <div className="tt-map" ref={mapBox} />

        {/* ── Search panel ──────────────────────────────────────────────── */}
        <div className="tt-panel" data-hidden={String(isMap)}>

          <div className="tt-panel__heading">
            <span className="tt-panel__heading-dot" aria-hidden="true" />
            Live traffic map
          </div>

          {/* From field */}
          <div className="tt-field">
            <div className="tt-field__label">Starting point</div>
            <div ref={fromBoxEl} />
            {fromLabel === "My location" && (
              <div style={{ fontSize: "0.78rem", color: "var(--c-green)", fontWeight: 600, paddingLeft: 2 }}>
                ✓ Using your current location
              </div>
            )}
          </div>

          {/* Use my location */}
          <button
            className="tt-loc-btn"
            onClick={handleUseMyLocation}
            disabled={locating || !mapReady}
            type="button"
            aria-label="Use my current location as starting point"
          >
            <LocateFixed size={18} aria-hidden="true" />
            {locating ? "Getting location…" : "Use my location"}
          </button>

          <div className="tt-divider" />

          {/* To field */}
          <div className="tt-field">
            <div className="tt-field__label">Destination</div>
            <div ref={toBoxEl} />
          </div>

          {/* Error */}
          {error && (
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
            <div className="tt-legend__item">
              <div className="tt-legend__swatch" style={{ background: "#00AA55" }} />
              Clear
            </div>
            <div className="tt-legend__item">
              <div className="tt-legend__swatch" style={{ background: "#FF8C00" }} />
              Slow
            </div>
            <div className="tt-legend__item">
              <div className="tt-legend__swatch" style={{ background: "#CC0000" }} />
              Heavy
            </div>
          </div>

          {/* Submit */}
          <button
            className="tt-submit"
            onClick={handleShowRoute}
            disabled={busy || !mapReady}
            type="button"
          >
            {busy
              ? <><div className="tt-spinner" aria-hidden="true" /> Checking traffic…</>
              : "Show route"
            }
          </button>

          {/* Route info (desktop — inside panel) */}
          {routeInfos.length > 0 && (
            <>
              <div className="tt-divider" style={{ marginTop: 8 }} />
              <div className="tt-route-strip" role="list" aria-label="Route options">
                {routeInfos.map((r, i) => {
                  const delay = Math.round((r.durationMs - r.staticMs) / 60000);
                  return (
                    <div
                      key={i}
                      className="tt-route-row"
                      data-picked={String(i === picked)}
                      role="listitem"
                      onClick={() => selectRoute(i)}
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && selectRoute(i)}
                      aria-label={`Route ${i + 1}: ${fmtMins(r.durationMs)}${delay > 0 ? `, ${delay} min delay` : ""}`}
                    >
                      <span
                        className="tt-route-row__dot"
                        style={{ background: ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1] }}
                        aria-hidden="true"
                      />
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
            </>
          )}

        </div>

        {/* ── Floating back button (mobile map view only) ────────────────── */}
        {isMap && (
          <button className="tt-back-btn" onClick={handleBack} type="button" aria-label="Back to search">
            <ArrowLeft size={18} aria-hidden="true" />
            Change locations
          </button>
        )}

        {/* ── Mobile bottom strip (route options while map is shown) ──────── */}
        {isMap && routeInfos.length > 0 && (
          <div className="tt-mobile-strip">
            <div className="tt-route-strip" role="list" aria-label="Route options">
              {routeInfos.map((r, i) => {
                const delay = Math.round((r.durationMs - r.staticMs) / 60000);
                return (
                  <div
                    key={i}
                    className="tt-route-row"
                    data-picked={String(i === picked)}
                    role="listitem"
                    onClick={() => selectRoute(i)}
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && selectRoute(i)}
                    aria-label={`Route ${i + 1}: ${fmtMins(r.durationMs)}${delay > 0 ? `, ${delay} min delay` : ""}`}
                  >
                    <span
                      className="tt-route-row__dot"
                      style={{ background: ROUTE_COLORS[i] ?? ROUTE_COLORS[ROUTE_COLORS.length - 1] }}
                      aria-hidden="true"
                    />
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
          </div>
        )}

        {/* Mobile error while in map view */}
        {isMap && error && (
          <div style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top,0px))", right: 14, left: 72, zIndex: 20 }}>
            <div className="tt-error" role="alert">
              <span className="tt-error__icon" aria-hidden="true">{error.icon}</span>
              <div className="tt-error__body">
                <strong>{error.heading}</strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
