/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";
import Splash from "./components/Splash";

setOptions({ key: import.meta.env.VITE_MAPS_KEY, v: "weekly", region: "KE" });

type Route = google.maps.routes.Route;
type LL = google.maps.LatLngLiteral;

const ll = (p: any): LL => new google.maps.LatLng(p).toJSON();
const mins = (ms = 0) => Math.max(1, Math.round(ms / 60000));
const dist = (m: number) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
const clock = (ms: number) => new Date(Date.now() + ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// Flat-earth maths is accurate enough over one road segment
const xy = (p: LL, o: LL) => [(p.lng - o.lng) * 111320 * Math.cos((o.lat * Math.PI) / 180), (p.lat - o.lat) * 110540];
const metres = (a: LL, b: LL) => Math.hypot(...(xy(b, a) as [number, number]));
const bearing = (a: LL, b: LL) => { const [x, y] = xy(b, a); return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360; };

function snap(p: LL, path: LL[], start: number) {
  let best = { off: Infinity, seg: start, point: path[start], t: 0 };
  for (let i = start; i < path.length - 1; i++) {
    const [ax, ay] = xy(path[i], p), [bx, by] = xy(path[i + 1], p);
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(ax + t * dx, ay + t * dy);
    if (off < best.off) best = { off, seg: i, t, point: {
      lat: path[i].lat + t * (path[i + 1].lat - path[i].lat),
      lng: path[i].lng + t * (path[i + 1].lng - path[i].lng) } };
  }
  return best;
}

function prepare(route: Route) {
  const path = (route.path ?? []).map(ll);
  const along = [0];
  for (let i = 1; i < path.length; i++) along.push(along[i - 1] + metres(path[i - 1], path[i]));
  const total = along[along.length - 1];
  const steps = route.legs?.flatMap((l) => l.steps) ?? [];
  const sum = steps.reduce((s, x) => s + (x.distanceMeters ?? 0), 0) || 1;
  let run = 0;
  const ends = steps.map((x) => ((run += x.distanceMeters ?? 0) * total) / sum);
  return { route, path, along, total, steps, ends };
}

const arrow = (m = "") =>
  m.includes("UTURN") ? "↶" : m.includes("ROUNDABOUT") ? "⟳" :
  m.includes("LEFT") ? (m.includes("SLIGHT") ? "↖" : "↰") :
  m.includes("RIGHT") ? (m.includes("SLIGHT") ? "↗" : "↱") : "↑";

async function getRoutes(origin: LL, destination: LL, alternatives: boolean) {
  const { Route } = await importLibrary("routes");
  const res = await Route.computeRoutes({
    origin, destination, travelMode: "DRIVING",
    routingPreference: "TRAFFIC_AWARE_OPTIMAL",
    computeAlternativeRoutes: alternatives,
    extraComputations: ["TRAFFIC_ON_POLYLINE"],
    fields: ["path", "speedPaths", "legs", "distanceMeters", "durationMillis",
             "staticDurationMillis", "description", "viewport", "warnings"],
  });
  return [...(res.routes ?? [])].sort((a, b) => (a.durationMillis ?? 0) - (b.durationMillis ?? 0));
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;800&display=swap');
#root{width:100%;max-width:none;margin:0;padding:0;border:0;text-align:left}
body{margin:0}
.app{position:relative;height:100dvh;overflow:hidden;font-family:Overpass,system-ui,sans-serif;color:#10231a}
.map{position:absolute;inset:0}
.top,.sheet{position:absolute;left:0;right:0;margin:auto;max-width:480px;z-index:2}
.top{top:0;padding:calc(10px + env(safe-area-inset-top)) 10px 0}
.sheet{bottom:0;background:#fff;border-radius:20px 20px 0 0;box-shadow:0 -6px 24px #0003;
  padding:14px 16px calc(14px + env(safe-area-inset-bottom));max-height:46dvh;overflow:auto}
.card{background:#fff;border-radius:14px;padding:10px;display:grid;gap:8px;box-shadow:0 6px 24px #0003}
.card gmp-place-autocomplete{width:100%;color-scheme:light}
.sign{background:#0b5d3b;color:#fff;border-radius:14px;border:3px solid #fff;box-shadow:0 6px 24px #0005;
  display:flex;gap:14px;align-items:center;padding:12px 16px}
.sign b{font-size:44px;line-height:1}.sign strong{display:block;font-size:30px;font-weight:800}
button{font:inherit;font-weight:600;cursor:pointer;border:0;border-radius:12px;padding:12px 16px;background:#e8efeb;color:inherit}
button:disabled{opacity:.5}
button:focus-visible{outline:3px solid #1a73e8}
.go{background:#ffd23f;font-weight:800;width:100%;margin-top:10px}
.route{display:flex;justify-content:space-between;gap:12px;width:100%;text-align:left;background:#fff;border:2px solid #e8efeb;margin-top:8px}
.route[aria-pressed=true]{border-color:#0b5d3b;background:#eef7f2}
.big{font-size:28px;font-weight:800}
.row{display:flex;gap:8px;align-items:center;justify-content:space-between}
.me{width:0;height:0;border:13px solid transparent;border-bottom:30px solid #1a73e8;border-top:0;filter:drop-shadow(0 0 3px #fff)}
p{margin:6px 0}
`;

export default function App() {
  const mapBox = useRef<HTMLDivElement>(null);
  const fromBox = useRef<HTMLDivElement>(null);
  const toBox = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const me = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const lines = useRef<google.maps.Polyline[]>([]);
  const trip = useRef<ReturnType<typeof prepare> | null>(null);
  const nav = useRef({ watch: 0, seg: 0, off: 0, busy: false, fetched: 0, said: "", last: null as LL | null, heading: 0 });
  const follow = useRef(true);
  const voice = useRef(true);
  const lock = useRef<any>(null);

  const [from, setFrom] = useState<LL | null>(null);
  const [to, setTo] = useState<LL | null>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [picked, setPicked] = useState(0);
  const [driving, setDriving] = useState(false);
  const [info, setInfo] = useState({ icon: "↑", gap: "", text: "Waiting for GPS…", ms: 0, m: 0 });
  const [message, setMessage] = useState("Where are you going?");
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [free, setFree] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const say = (text: string) => {
    if (!voice.current) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  useEffect(() => {
    (async () => {
      const { Map, TrafficLayer, RenderingType } = await importLibrary("maps");
      const { PlaceAutocompleteElement } = await importLibrary("places");
      await importLibrary("marker");
      map.current = new Map(mapBox.current!, {
        center: { lat: -1.2864, lng: 36.8172 }, zoom: 13,
        mapId: "DEMO_MAP_ID", renderingType: RenderingType.VECTOR,
        disableDefaultUI: true, gestureHandling: "greedy",
      });
      new TrafficLayer().setMap(map.current);
      map.current.addListener("dragstart", () => { follow.current = false; setFree(true); });
      setMapReady(true);
      const search = (box: HTMLDivElement, label: string, save: (p: LL) => void) => {
        const input = new PlaceAutocompleteElement({ includedRegionCodes: ["ke"] });
        input.setAttribute("placeholder", label);
        input.addEventListener("gmp-select", async (e: any) => {
          const place = e.placePrediction.toPlace();
          await place.fetchFields({ fields: ["location"] });
          save(ll(place.location));
          setRoutes([]);
        });
        box.replaceChildren(input);
      };
      search(fromBox.current!, "From (leave empty for my location)", setFrom);
      search(toBox.current!, "Where to?", setTo);
    })().catch(() => { setMapReady(true); setMessage("The map did not load. Check your API key and internet."); });
    return () => { navigator.geolocation.clearWatch(nav.current.watch); speechSynthesis.cancel(); };
  }, []);

  useEffect(() => {
    lines.current.forEach((l) => l.setMap(null));
    lines.current = routes.flatMap((r, i) => {
      if (driving && i !== picked) return [];
      const made = r.createPolylines(i === picked ? {} : { polylineOptions: { strokeColor: "#9aa5a0" } });
      made.forEach((l) => {
        l.setOptions({ zIndex: i === picked ? 2 : 1, strokeWeight: i === picked ? 8 : 5 });
        l.addListener("click", () => setPicked(i));
        l.setMap(map.current);
      });
      return made;
    });
  }, [routes, picked, driving]);

  async function findRoutes() {
    if (!to) return;
    setBusy(true);
    setMessage("Checking traffic…");
    try {
      const origin = from ?? await new Promise<LL>((ok, fail) =>
        navigator.geolocation.getCurrentPosition(
          (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), fail,
          { enableHighAccuracy: true, timeout: 10000 }));
      const found = await getRoutes(origin, to, true);
      setRoutes(found);
      setPicked(0);
      setMessage(found.length ? "" : "No driving route found.");
      if (found[0]?.viewport) map.current?.fitBounds(found[0].viewport, { top: 180, bottom: 320, left: 40, right: 40 });
    } catch {
      setMessage("No route. Allow location access, or choose a starting point, then try again.");
    } finally {
      setBusy(false);
    }
  }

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
    else if (n.last && metres(n.last, here) > 8) n.heading = bearing(n.last, here);
    n.last = here;
    me.current!.position = shown;
    (me.current!.content as HTMLElement).style.transform =
      `rotate(${follow.current ? 0 : n.heading - (map.current?.getHeading() ?? 0)}deg)`;
    if (follow.current) map.current?.moveCamera({ center: shown, heading: n.heading, tilt: 50, zoom: 17.5 });

    // First fix off the route, three in a row later, or a 3-minute traffic refresh
    if (off && (n.off >= 3 || n.fetched === 0)) return void reroute(here, "Rerouting.");
    if (n.fetched === 0) n.fetched = Date.now();
    if (Date.now() - n.fetched > 180000) reroute(here, "");

    const done = t.along[s.seg] + s.t * (t.along[s.seg + 1] - t.along[s.seg]);
    const left = t.total - done;
    if (!off && left < 30) {
      say("You have arrived.");
      stop("You have arrived.");
      return;
    }
    let i = t.ends.findIndex((e) => e > done + 5);
    if (i < 0) i = t.steps.length - 1;
    const next = t.steps[i + 1];
    const gap = Math.max(0, t.ends[i] - done);
    const text = next?.instructions ?? "Arrive at your destination";
    setInfo({ icon: arrow(next?.maneuver ?? ""), gap: dist(gap), text,
      ms: (t.route.durationMillis ?? 0) * (left / t.total), m: left });
    const stage = gap < 60 ? "now" : gap < 300 ? "soon" : "far";
    const key = `${i}-${stage}`;
    if (n.said !== key) {
      n.said = key;
      say(stage === "now" ? text : `In ${dist(gap).replace("km", "kilometres").replace(/ m$/, " metres")}, ${text}`);
    }
  }

  async function start() {
    const route = routes[picked];
    if (!route?.path?.length) return;
    const { AdvancedMarkerElement } = await importLibrary("marker");
    const dot = document.createElement("div");
    dot.className = "me";
    me.current = new AdvancedMarkerElement({ map: map.current, content: dot });
    trip.current = prepare(route);
    follow.current = true;
    setFree(false);
    setDriving(true);
    say("Starting navigation.");
    lock.current = await (navigator as any).wakeLock?.request("screen").catch(() => null);
    Object.assign(nav.current, { seg: 0, off: 0, fetched: 0, said: "", last: null });
    nav.current.watch = navigator.geolocation.watchPosition(onFix,
      () => setInfo((v) => ({ ...v, text: "GPS signal lost. Check location access." })),
      { enableHighAccuracy: true, maximumAge: 1000 });
  }

  function stop(note = "Where are you going?") {
    navigator.geolocation.clearWatch(nav.current.watch);
    nav.current.watch = 0;
    lock.current?.release();
    if (me.current) me.current.map = null;
    map.current?.moveCamera({ heading: 0, tilt: 0, zoom: 14 });
    setDriving(false);
    setRoutes([]);
    setMessage(note);
  }

  return (
    <div className="app">
      <style>{css}</style>
      <Splash mapReady={mapReady} onDone={() => setSplashDone(true)} />
      {/* Map div is always mounted so Google Maps can attach to it */}
      <div className="map" ref={mapBox} />
      <div className="top" style={{ visibility: splashDone ? undefined : "hidden" }}>
        {/* Hidden, not removed, so the search boxes survive a trip */}
        <div className="card" style={{ display: driving ? "none" : undefined }}>
          <div ref={fromBox} />
          <div ref={toBox} />
        </div>
        {driving && (
          <div className="sign" aria-live="polite">
            <b>{info.icon}</b>
            <div><strong>{info.gap}</strong>{info.text}</div>
          </div>
        )}
      </div>
      <div className="sheet" style={{ visibility: splashDone ? undefined : "hidden" }}>
        {driving ? (
          <>
            <div className="row">
              <div><span className="big">{info.ms ? `${mins(info.ms)} min` : "…"}</span>
                <p>{info.ms ? `${dist(info.m)}, arrive ${clock(info.ms)}` : ""}</p></div>
              <button onClick={() => stop()}>End trip</button>
            </div>
            <div className="row">
              <button onClick={() => { voice.current = muted; setMuted(!muted); speechSynthesis.cancel(); }}>
                {muted ? "Turn voice on" : "Mute voice"}
              </button>
              {free && <button onClick={() => { follow.current = true; setFree(false); }}>Re-centre</button>}
            </div>
            {routes[0]?.warnings?.map((w) => <p key={w}>{w}</p>)}
          </>
        ) : (
          <>
            {message && <p>{message}</p>}
            {routes.map((r, i) => {
              const late = Math.round(((r.durationMillis ?? 0) - (r.staticDurationMillis ?? 0)) / 60000);
              return (
                <button key={i} className="route" aria-pressed={i === picked} onClick={() => setPicked(i)}>
                  <span><span className="big">{mins(r.durationMillis ?? 0)} min</span><br />
                    {r.description ? `via ${r.description}, ` : ""}{dist(r.distanceMeters ?? 0)}</span>
                  <span>Arrive {clock(r.durationMillis ?? 0)}<br />{late > 0 ? `+${late} min traffic` : "No delay reported"}</span>
                </button>
              );
            })}
            {routes.length > 0 && <p>Follow road signs and traffic laws. Set up before you drive.</p>}
            <button className="go" onClick={routes.length ? start : findRoutes} disabled={!to || busy}>
              {routes.length ? "Start driving" : busy ? "Checking…" : "Show routes"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}