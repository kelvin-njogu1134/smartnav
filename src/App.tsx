/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";
import {
  Navigation2, Volume2, VolumeX, Crosshair,
  ArrowUp, ArrowUpLeft, ArrowUpRight, ArrowLeft, ArrowRight,
  RotateCcw, CircleDot, Map as MapIcon, Navigation as NavIcon,
} from "lucide-react";
import Splash from "./components/Splash";
import SearchCard from "./components/SearchCard";
import ErrorBanner, { type ErrorKind } from "./components/ErrorBanner";
import ArrivalScreen from "./components/ArrivalScreen";
import TrafficTab from "./components/TrafficTab";
import "./components/MapScreen.css";

/* ── Types ──────────────────────────────────────────────────────────────── */

type Route = google.maps.routes.Route;
type LL = google.maps.LatLngLiteral;

/* ── Pure helpers (unchanged from original) ─────────────────────────────── */

const ll = (p: any): LL => new google.maps.LatLng(p).toJSON();
const mins = (ms = 0) => Math.max(1, Math.round(ms / 60000));
const dist = (m: number) =>
  m < 950
    ? `${Math.max(10, Math.round(m / 10) * 10)} m`
    : `${(m / 1000).toFixed(1)} km`;
const clock = (ms: number) =>
  new Date(Date.now() + ms).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

// Flat-earth maths is accurate enough over one road segment
const xy = (p: LL, o: LL) => [
  (p.lng - o.lng) * 111320 * Math.cos((o.lat * Math.PI) / 180),
  (p.lat - o.lat) * 110540,
];
const metres = (a: LL, b: LL) =>
  Math.hypot(...(xy(b, a) as [number, number]));
const bearing = (a: LL, b: LL) => {
  const [x, y] = xy(b, a);
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
};

function snap(p: LL, path: LL[], start: number) {
  let best = { off: Infinity, seg: start, point: path[start], t: 0 };
  for (let i = start; i < path.length - 1; i++) {
    const [ax, ay] = xy(path[i], p),
      [bx, by] = xy(path[i + 1], p);
    const dx = bx - ax,
      dy = by - ay;
    const t = Math.max(
      0,
      Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))
    );
    const off = Math.hypot(ax + t * dx, ay + t * dy);
    if (off < best.off)
      best = {
        off,
        seg: i,
        t,
        point: {
          lat: path[i].lat + t * (path[i + 1].lat - path[i].lat),
          lng: path[i].lng + t * (path[i + 1].lng - path[i].lng),
        },
      };
  }
  return best;
}

function prepare(route: Route) {
  const path = (route.path ?? []).map(ll);
  const along = [0];
  for (let i = 1; i < path.length; i++)
    along.push(along[i - 1] + metres(path[i - 1], path[i]));
  const total = along[along.length - 1];
  const steps = route.legs?.flatMap((l) => l.steps) ?? [];
  const sum = steps.reduce((s, x) => s + (x.distanceMeters ?? 0), 0) || 1;
  let run = 0;
  const ends = steps.map(
    (x) => ((run += x.distanceMeters ?? 0) * total) / sum
  );
  return { route, path, along, total, steps, ends };
}

const ICON_SIZE = 28;

/** Maps a Google Routes maneuver string to a Lucide icon element. */
function maneuverIcon(m = ""): React.ReactNode {
  if (m.includes("UTURN"))       return <RotateCcw   size={ICON_SIZE} />;
  if (m.includes("ROUNDABOUT"))  return <CircleDot   size={ICON_SIZE} />;
  if (m.includes("LEFT")) {
    if (m.includes("SLIGHT"))    return <ArrowUpLeft  size={ICON_SIZE} />;
    if (m.includes("SHARP"))     return <ArrowLeft    size={ICON_SIZE} />;
                                 return <ArrowUpLeft  size={ICON_SIZE} />;
  }
  if (m.includes("RIGHT")) {
    if (m.includes("SLIGHT"))    return <ArrowUpRight size={ICON_SIZE} />;
    if (m.includes("SHARP"))     return <ArrowRight   size={ICON_SIZE} />;
                                 return <ArrowUpRight size={ICON_SIZE} />;
  }
  if (m.includes("MERGE"))       return <ArrowUp      size={ICON_SIZE} />;
  if (m.includes("RAMP"))        return <ArrowUpRight size={ICON_SIZE} />;
  if (m.includes("FORK_LEFT"))   return <ArrowUpLeft  size={ICON_SIZE} />;
  if (m.includes("FORK_RIGHT"))  return <ArrowUpRight size={ICON_SIZE} />;
                                 return <ArrowUp      size={ICON_SIZE} />;
}

async function getRoutes(
  origin: LL,
  destination: LL,
  alternatives: boolean
) {
  const { Route } = await importLibrary("routes");
  const res = await Route.computeRoutes({
    origin,
    destination,
    travelMode: "DRIVING",
    routingPreference: "TRAFFIC_AWARE_OPTIMAL",
    computeAlternativeRoutes: alternatives,
    extraComputations: ["TRAFFIC_ON_POLYLINE"],
    fields: [
      "path",
      "speedPaths",
      "legs",
      "distanceMeters",
      "durationMillis",
      "staticDurationMillis",
      "description",
      "viewport",
      "warnings",
    ],
  });
  return [...(res.routes ?? [])].sort(
    (a, b) => (a.durationMillis ?? 0) - (b.durationMillis ?? 0)
  );
}

/* ── Classify API errors into ErrorKind ─────────────────────────────────── */

function classifyError(err: unknown): ErrorKind {
  const msg = String(err).toLowerCase();
  if (msg.includes("quota") || msg.includes("exceeded")) return "quota";
  if (
    msg.includes("invalidkey") ||
    msg.includes("api key") ||
    msg.includes("not authorized")
  )
    return "invalid-key";
  if (
    msg.includes("network") ||
    msg.includes("failed to fetch") ||
    msg.includes("networkerror")
  )
    return "no-internet";
  return "map-load-fail";
}

/* ── Component ──────────────────────────────────────────────────────────── */

export default function App() {
  // Initialise the Maps loader once when this component first mounts.
  // Kept here (not module level) so Maps is never loaded on the landing page.
  setOptions({ key: import.meta.env.VITE_MAPS_KEY, v: "weekly", region: "KE" });

  /* DOM refs */
  const mapBox  = useRef<HTMLDivElement>(null);

  /* Google Maps refs */
  const map   = useRef<google.maps.Map | null>(null);
  const me    = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const lines = useRef<google.maps.Polyline[]>([]);

  /* Navigation state refs (mutated during GPS callbacks, not React state) */
  const trip = useRef<ReturnType<typeof prepare> | null>(null);
  const nav  = useRef({
    watch: 0, seg: 0, off: 0, busy: false,
    fetched: 0, said: "", last: null as LL | null, heading: 0,
  });
  const follow = useRef(true);
  const voice  = useRef(true);
  const lock   = useRef<any>(null);

  /* React state */
  const [from,       setFrom]       = useState<LL | null>(null);
  const [to,         setTo]         = useState<LL | null>(null);
  const [routes,     setRoutes]     = useState<Route[]>([]);
  const [picked,     setPicked]     = useState(0);
  const [driving,    setDriving]    = useState(false);
  const [info,       setInfo]       = useState<{
    icon: React.ReactNode; gap: string; text: string; ms: number; m: number;
  }>({
    icon: <ArrowUp size={ICON_SIZE} />, gap: "", text: "Waiting for GPS…", ms: 0, m: 0,
  });
  const [busy,       setBusy]       = useState(false);
  const [muted,      setMuted]      = useState(false);
  const [free,       setFree]       = useState(false);
  const [mapReady,   setMapReady]   = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [locating,   setLocating]   = useState(false);

  // errorKind: null = no error, string = show banner
  const [errorKind,  setErrorKind]  = useState<ErrorKind | null>(null);
  // statusMsg: neutral loading/info text shown in the sheet
  const [statusMsg,  setStatusMsg]  = useState("Where are you going?");
  // arrived: show the arrival screen with real trip data
  const [arrived, setArrived] = useState<{
    durationMs: number; distanceM: number; arrivedAt: number;
  } | null>(null);

  // tab: "navigate" | "traffic"
  const [activeTab, setActiveTab] = useState<"navigate" | "traffic">("navigate");

  // tap-to-set-destination
  const [tapMode,  setTapMode]  = useState(false);
  const [tapPoint, setTapPoint] = useState<LL | null>(null);
  const [tapLabel, setTapLabel] = useState("");

  /* ── Voice ────────────────────────────────────────────────────────────── */

  const say = (text: string) => {
    if (!voice.current) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  /* ── Map initialisation ───────────────────────────────────────────────── */

  useEffect(() => {
    (async () => {
      const { Map, TrafficLayer, RenderingType } = await importLibrary("maps");
      await importLibrary("marker");

      map.current = new Map(mapBox.current!, {
        center: { lat: -1.2864, lng: 36.8172 },
        zoom: 13,
        mapId: "DEMO_MAP_ID",
        renderingType: RenderingType.VECTOR,
        disableDefaultUI: true,
        gestureHandling: "greedy",
      });
      new TrafficLayer().setMap(map.current);
      map.current.addListener("dragstart", () => {
        follow.current = false;
        setFree(true);
      });
      // Tap-to-set-destination: any click on the map sets a pending tap point
      map.current.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        const pt = e.latLng.toJSON();
        setTapPoint(pt);
        setTapLabel(`${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}`);
        setTapMode(true);
      });
      setMapReady(true);
    })().catch((err) => {
      setMapReady(true);
      setErrorKind(classifyError(err));
    });

    return () => {
      navigator.geolocation.clearWatch(nav.current.watch);
      speechSynthesis.cancel();
    };
  }, []);

  /* ── Polyline sync ────────────────────────────────────────────────────── */

  useEffect(() => {
    lines.current.forEach((l) => l.setMap(null));
    lines.current = routes.flatMap((r, i) => {
      if (driving && i !== picked) return [];
      const made = r.createPolylines(
        i === picked ? {} : { polylineOptions: { strokeColor: "#9aa5a0" } }
      );
      made.forEach((l) => {
        l.setOptions({
          zIndex: i === picked ? 2 : 1,
          strokeWeight: i === picked ? 8 : 5,
        });
        l.addListener("click", () => setPicked(i));
        l.setMap(map.current);
      });
      return made;
    });
  }, [routes, picked, driving]);

  /* ── Use my location (fills From field) ──────────────────────────────── */

  function handleUseMyLocation() {
    setLocating(true);
    setErrorKind(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFrom({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        setRoutes([]);
        setStatusMsg("Starting point set to your location.");
      },
      (err) => {
        setLocating(false);
        setErrorKind(
          err.code === err.TIMEOUT ? "location-timeout" : "location-denied"
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  /* ── Find routes (unchanged logic) ───────────────────────────────────── */

  async function findRoutes() {
    if (!to) return;
    setBusy(true);
    setErrorKind(null);
    setStatusMsg("Checking traffic…");
    try {
      const origin =
        from ??
        (await new Promise<LL>((ok, fail) =>
          navigator.geolocation.getCurrentPosition(
            (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
            fail,
            { enableHighAccuracy: true, timeout: 10000 }
          )
        ));
      const found = await getRoutes(origin, to, true);
      setRoutes(found);
      setPicked(0);
      if (found.length) {
        setStatusMsg("");
      } else {
        setErrorKind("no-route");
        setStatusMsg("");
      }
      if (found[0]?.viewport)
        map.current?.fitBounds(found[0].viewport, {
          top: 180, bottom: 320, left: 40, right: 40,
        });
    } catch (err: any) {
      const code: number | undefined = err?.code;
      if (code === 1) setErrorKind("location-denied");
      else if (code === 3) setErrorKind("location-timeout");
      else setErrorKind(classifyError(err));
      setStatusMsg("");
    } finally {
      setBusy(false);
    }
  }

  /* ── Reroute (unchanged logic) ────────────────────────────────────────── */

  async function reroute(here: LL, reason: string) {
    const n = nav.current, session = n.watch;
    if (n.busy || !to || Date.now() - n.fetched < 15000) return;
    n.busy = true;
    n.fetched = Date.now();
    try {
      const [best] = await getRoutes(here, to, false);
      if (!best || session !== nav.current.watch) return;
      trip.current = prepare(best);
      Object.assign(n, { seg: 0, off: 0, said: "" });
      setRoutes([best]);
      setPicked(0);
      if (reason) say(reason);
    } catch {
      setInfo((v) => ({ ...v, text: "Could not update the route. Retrying." }));
    } finally {
      n.busy = false;
    }
  }

  /* ── GPS fix handler (unchanged logic) ───────────────────────────────── */

  function onFix(pos: GeolocationPosition) {
    const t = trip.current, n = nav.current;
    if (!t || !to) return;
    const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const s = snap(here, t.path, Math.max(0, n.seg - 3));
    const off = s.off > Math.max(50, pos.coords.accuracy);
    n.off = off ? n.off + 1 : 0;
    if (!off) n.seg = s.seg;
    const shown = off ? here : s.point;
    if (!off) n.heading = bearing(t.path[s.seg], t.path[s.seg + 1]);
    else if (n.last && metres(n.last, here) > 8)
      n.heading = bearing(n.last, here);
    n.last = here;
    me.current!.position = shown;
    (me.current!.content as HTMLElement).style.transform = `rotate(${
      follow.current ? 0 : n.heading - (map.current?.getHeading() ?? 0)
    }deg)`;
    if (follow.current)
      map.current?.moveCamera({
        center: shown, heading: n.heading, tilt: 50, zoom: 17.5,
      });

    if (off && (n.off >= 3 || n.fetched === 0))
      return void reroute(here, "Rerouting.");
    if (n.fetched === 0) n.fetched = Date.now();
    if (Date.now() - n.fetched > 180000) reroute(here, "");

    const done =
      t.along[s.seg] + s.t * (t.along[s.seg + 1] - t.along[s.seg]);
    const left = t.total - done;
    if (!off && left < 30) {
      say("You have arrived.");
      stop("arrived");
      return;
    }
    let i = t.ends.findIndex((e) => e > done + 5);
    if (i < 0) i = t.steps.length - 1;
    const next = t.steps[i + 1];
    const gap = Math.max(0, t.ends[i] - done);
    const text = next?.instructions ?? "Arrive at your destination";
    setInfo({
      icon: maneuverIcon(next?.maneuver ?? ""),
      gap: dist(gap),
      text,
      ms: (t.route.durationMillis ?? 0) * (left / t.total),
      m: left,
    });
    const stage = gap < 60 ? "now" : gap < 300 ? "soon" : "far";
    const key = `${i}-${stage}`;
    if (n.said !== key) {
      n.said = key;
      say(
        stage === "now"
          ? text
          : `In ${dist(gap)
              .replace("km", "kilometres")
              .replace(/ m$/, " metres")}, ${text}`
      );
    }
  }

  /* ── Start navigation (unchanged logic) ──────────────────────────────── */

  async function start() {
    const route = routes[picked];
    if (!route?.path?.length) return;
    const { AdvancedMarkerElement } = await importLibrary("marker");
    const dot = document.createElement("div");
    dot.className = "pn-me";
    me.current = new AdvancedMarkerElement({
      map: map.current,
      content: dot,
    });
    trip.current = prepare(route);
    follow.current = true;
    setFree(false);
    setDriving(true);
    setErrorKind(null);
    say("Starting navigation.");
    lock.current = await (navigator as any).wakeLock
      ?.request("screen")
      .catch(() => null);
    Object.assign(nav.current, {
      seg: 0, off: 0, fetched: 0, said: "", last: null,
    });
    nav.current.watch = navigator.geolocation.watchPosition(
      onFix,
      () => setInfo((v) => ({ ...v, text: "GPS signal lost. Check location access." })),
      { enableHighAccuracy: true, maximumAge: 1000 }
    );
  }

  /* ── Stop navigation ──────────────────────────────────────────────────── */

  function stop(reason: "user" | "arrived" = "user") {
    // Capture trip summary before clearing trip ref
    const summary = trip.current
      ? {
          durationMs: trip.current.route.durationMillis ?? 0,
          distanceM:  trip.current.total,
          arrivedAt:  Date.now(),
        }
      : null;

    navigator.geolocation.clearWatch(nav.current.watch);
    nav.current.watch = 0;
    lock.current?.release();
    if (me.current) me.current.map = null;
    trip.current = null;
    map.current?.moveCamera({ heading: 0, tilt: 0, zoom: 14 });
    setDriving(false);
    setRoutes([]);
    setErrorKind(null);

    if (reason === "arrived" && summary) {
      setArrived(summary);
    } else {
      setStatusMsg("Where are you going?");
    }
  }

  /* ── Render ───────────────────────────────────────────────────────────── */

  // The search card and sheet are hidden (not removed) until splash is done
  // so the autocomplete web components stay mounted and don't lose state.
  const uiVisible = splashDone;

  return (
    <div className="pn-app">
      {/* ── Arrival screen (above everything when trip ends) ───────────── */}
      {arrived && (
        <ArrivalScreen
          durationMs={arrived.durationMs}
          distanceM={arrived.distanceM}
          arrivedAt={arrived.arrivedAt}
          onDone={() => {
            setArrived(null);
            setStatusMsg("Where are you going?");
          }}
        />
      )}

      {/* ── Splash ─────────────────────────────────────────────────────── */}
      <Splash mapReady={mapReady} onDone={() => setSplashDone(true)} />

      {/* ── Tab bar — hidden while driving ────────────────────────────── */}
      {!driving && splashDone && (
        <div className="pn-tab-bar" role="tablist" aria-label="App sections">
          <button
            role="tab"
            aria-selected={activeTab === "navigate"}
            className={`pn-tab${activeTab === "navigate" ? " pn-tab--active" : ""}`}
            onClick={() => setActiveTab("navigate")}
          >
            <NavIcon size={18} aria-hidden="true" />
            Navigate
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "traffic"}
            className={`pn-tab${activeTab === "traffic" ? " pn-tab--active" : ""}`}
            onClick={() => setActiveTab("traffic")}
          >
            <MapIcon size={18} aria-hidden="true" />
            Traffic
          </button>
        </div>
      )}

      {/* ── Traffic tab (kept mounted, hidden when not active) ─────────── */}
      <div
        className="pn-tab-content"
        style={{ display: activeTab === "traffic" && splashDone ? "block" : "none" }}
        role="tabpanel"
        aria-label="Traffic"
      >
        <TrafficTab />
      </div>

      {/* ── Navigate tab content ───────────────────────────────────────── */}
      <div
        className="pn-tab-content"
        style={{ display: activeTab === "navigate" || driving ? "block" : "none" }}
        role="tabpanel"
        aria-label="Navigate"
      >
        {/* Map (always mounted) */}
        <div className="pn-map" ref={mapBox} />

        {/* Single SearchCard instance (CSS positions it) */}
        {!driving && (
          <div
            className="pn-search-wrapper"
            style={{ visibility: uiVisible ? undefined : "hidden" }}
          >
            <SearchCard
              onFromSelect={(loc) => { setFrom(loc); setRoutes([]); setErrorKind(null); }}
              onToSelect={(loc)   => { setTo(loc);   setRoutes([]); setErrorKind(null); }}
              onUseMyLocation={handleUseMyLocation}
              locating={locating}
              tapping={tapMode}
              tapLabel={tapLabel}
              onConfirmTap={() => {
                if (tapPoint) {
                  setTo(tapPoint);
                  setRoutes([]);
                  setErrorKind(null);
                }
                setTapMode(false);
                setTapPoint(null);
                setTapLabel("");
              }}
              onCancelTap={() => {
                setTapMode(false);
                setTapPoint(null);
                setTapLabel("");
              }}
            />
          </div>
        )}

        {/* Turn banner (mobile, driving) */}
        {driving && (
          <div
            className="pn-top-mobile"
            style={{ visibility: uiVisible ? undefined : "hidden" }}
          >
            <div className="pn-sign" aria-live="polite" aria-atomic="true">
              <span className="pn-sign__icon" aria-hidden="true">{info.icon}</span>
              <div>
                <span className="pn-sign__dist">{info.gap}</span>
                <div className="pn-sign__text">{info.text}</div>
              </div>
            </div>
          </div>
        )}

        {/* Desktop side panel */}
        <div
          className="pn-side-panel"
          style={{ visibility: uiVisible ? undefined : "hidden" }}
        >
          {!driving && (
            <>
              {errorKind && <ErrorBanner kind={errorKind} />}
              {statusMsg && !errorKind && (
                <ErrorBanner kind="info" message={statusMsg} />
              )}
              <RoutesPanel
                routes={routes}
                picked={picked}
                onPick={setPicked}
                busy={busy}
                hasTo={!!to}
                onFindRoutes={findRoutes}
                onStart={start}
              />
            </>
          )}
          {driving && (
            <>
              <div className="pn-sign pn-sign--panel" aria-live="polite" aria-atomic="true">
                <span className="pn-sign__icon" aria-hidden="true">{info.icon}</span>
                <div>
                  <span className="pn-sign__dist">{info.gap}</span>
                  <div className="pn-sign__text">{info.text}</div>
                </div>
              </div>
              <NavPanel
                info={info}
                muted={muted}
                free={free}
                routes={routes}
                onMuteToggle={() => { voice.current = muted; setMuted(!muted); speechSynthesis.cancel(); }}
                onRecentre={() => { follow.current = true; setFree(false); }}
                onStop={() => stop("user")}
              />
            </>
          )}
        </div>

        {/* Mobile bottom sheet */}
        <div
          className="pn-sheet-mobile"
          style={{ visibility: uiVisible ? undefined : "hidden" }}
        >
          {!driving && (
            <>
              {errorKind && <ErrorBanner kind={errorKind} />}
              {statusMsg && !errorKind && (
                <ErrorBanner kind="info" message={statusMsg} />
              )}
              <RoutesPanel
                routes={routes}
                picked={picked}
                onPick={setPicked}
                busy={busy}
                hasTo={!!to}
                onFindRoutes={findRoutes}
                onStart={start}
              />
            </>
          )}
          {driving && (
            <NavPanel
              info={info}
              muted={muted}
              free={free}
              routes={routes}
              onMuteToggle={() => { voice.current = muted; setMuted(!muted); speechSynthesis.cancel(); }}
              onRecentre={() => { follow.current = true; setFree(false); }}
              onStop={() => stop("user")}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Sub-components — defined in this file because they depend on App state
   types (Route, info shape) but are small enough not to warrant own files.
══════════════════════════════════════════════════════════════════════════ */

/* ── Routes panel ─────────────────────────────────────────────────────── */

interface RoutesPanelProps {
  routes: Route[];
  picked: number;
  onPick: (i: number) => void;
  busy: boolean;
  hasTo: boolean;
  onFindRoutes: () => void;
  onStart: () => void;
}

function RoutesPanel({
  routes, picked, onPick, busy, hasTo, onFindRoutes, onStart,
}: RoutesPanelProps) {
  return (
    <>
      {routes.length > 0 && (
        <div className="pn-route-list" role="list" aria-label="Available routes">
          {routes.map((r, i) => {
            const late = Math.round(
              ((r.durationMillis ?? 0) - (r.staticDurationMillis ?? 0)) / 60000
            );
            return (
              <button
                key={i}
                role="listitem"
                className="pn-route-card"
                aria-pressed={i === picked}
                onClick={() => onPick(i)}
              >
                <div>
                  {i === 0 && (
                    <span className="pn-route-card__fastest">Fastest</span>
                  )}
                  <div className="pn-route-card__time">
                    {mins(r.durationMillis ?? 0)} min
                  </div>
                  <div className="pn-route-card__meta">
                    {r.description ? `via ${r.description}, ` : ""}
                    {dist(r.distanceMeters ?? 0)}
                  </div>
                </div>
                <div className="pn-route-card__right">
                  <div>Arrive {clock(r.durationMillis ?? 0)}</div>
                  {late > 0 ? (
                    <div className="pn-route-card__delay">+{late} min traffic</div>
                  ) : (
                    <div>No delay reported</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
      {routes.length > 0 && (
        <p className="pn-legal">
          Follow road signs and traffic laws. Set up your route before you drive.
        </p>
      )}
      <button
        className="pn-btn-primary"
        onClick={routes.length ? onStart : onFindRoutes}
        disabled={!hasTo || busy}
      >
        {routes.length ? (
          <><Navigation2 size={18} aria-hidden="true" /> Start driving</>
        ) : busy ? (
          "Checking…"
        ) : (
          "Show routes"
        )}
      </button>
    </>
  );
}

/* ── Navigation controls panel ───────────────────────────────────────── */

interface NavPanelProps {
  info: { icon: React.ReactNode; gap: string; text: string; ms: number; m: number };
  muted: boolean;
  free: boolean;
  routes: Route[];
  onMuteToggle: () => void;
  onRecentre: () => void;
  onStop: () => void;
}

function NavPanel({ info, muted, free, routes, onMuteToggle, onRecentre, onStop }: NavPanelProps) {
  return (
    <>
      <div className="pn-row">
        <div className="pn-eta">
          <span className="pn-eta__time">
            {info.ms ? `${mins(info.ms)} min` : "…"}
          </span>
          {info.ms ? (
            <span className="pn-eta__detail">
              {dist(info.m)} · arrive {clock(info.ms)}
            </span>
          ) : null}
        </div>
        <button className="pn-btn pn-btn--danger" onClick={onStop}>
          End trip
        </button>
      </div>
      <div className="pn-row" style={{ marginTop: 8 }}>
        <button className="pn-btn" onClick={onMuteToggle} aria-pressed={muted}>
          {muted
            ? <><VolumeX size={16} aria-hidden="true" /> Muted</>
            : <><Volume2 size={16} aria-hidden="true" /> Voice on</>
          }
        </button>
        {free && (
          <button className="pn-btn" onClick={onRecentre}>
            <Crosshair size={16} aria-hidden="true" /> Re-centre
          </button>
        )}
      </div>
      {routes[0]?.warnings?.map((w) => (
        <p key={w} className="pn-legal" style={{ marginTop: 8 }}>{w}</p>
      ))}
    </>
  );
}
