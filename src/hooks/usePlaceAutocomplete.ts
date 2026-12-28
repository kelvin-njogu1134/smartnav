/**
 * usePlaceAutocomplete
 *
 * Wraps google.maps.places.AutocompleteSuggestion with:
 *  - Session tokens (one token per search session, refreshed on place selection)
 *  - 3-character minimum before any request is fired
 *  - 600 ms debounce
 *  - In-memory LRU cache (up to CACHE_SIZE unique queries)
 *  - Kenya region restriction
 *  - 429 / RESOURCE_EXHAUSTED detection — sets `quotaHit` and stops retrying
 *
 * Usage:
 *   const ac = usePlaceAutocomplete();
 *   <input value={ac.query} onChange={e => ac.setQuery(e.target.value)} />
 *   {ac.suggestions.map(s => <li onClick={() => ac.select(s)}>…</li>)}
 *
 * ac.select(suggestion) resolves the suggestion to a LatLngLiteral and
 * calls onSelect(ll, displayName).  Pass onSelect as an argument to the hook.
 */

/// <reference types="google.maps" />
import { useState, useEffect, useRef, useCallback } from "react";
import { importLibrary } from "@googlemaps/js-api-loader";

export type Suggestion = google.maps.places.AutocompleteSuggestion;

export interface UsePlaceAutocompleteOptions {
  onSelect: (loc: google.maps.LatLngLiteral, displayName: string) => void;
}

export interface UsePlaceAutocompleteResult {
  query: string;
  setQuery: (q: string) => void;
  suggestions: Suggestion[];
  loading: boolean;
  /** True when a 429/quota error has been received. Never retries automatically. */
  quotaHit: boolean;
  /** Call when the user selects a suggestion. Resolves location, calls onSelect, resets list. */
  select: (s: Suggestion) => Promise<void>;
  /** Programmatically set a display label (e.g. "My location") without a search */
  setLabel: (label: string) => void;
  /** Current display label (either typed query or last confirmed place name) */
  label: string;
}

/* ── LRU cache ──────────────────────────────────────────────────────────── */

const CACHE_SIZE = 60;
// Key: normalised query string → Value: array of suggestions
const cache = new Map<string, Suggestion[]>();

function cacheGet(key: string): Suggestion[] | undefined {
  const v = cache.get(key);
  if (v !== undefined) {
    // Refresh recency: delete and re-insert
    cache.delete(key);
    cache.set(key, v);
  }
  return v;
}

function cacheSet(key: string, value: Suggestion[]) {
  if (cache.size >= CACHE_SIZE) {
    // Evict oldest (first) entry
    cache.delete(cache.keys().next().value!);
  }
  cache.set(key, value);
}

const normalise = (s: string) => s.trim().toLowerCase();

/* ── Constants ──────────────────────────────────────────────────────────── */

const DEBOUNCE_MS = 600;
const MIN_CHARS   = 3;

/* ── Hook ───────────────────────────────────────────────────────────────── */

export function usePlaceAutocomplete(
  opts: UsePlaceAutocompleteOptions
): UsePlaceAutocompleteResult {
  const onSelectRef = useRef(opts.onSelect);
  onSelectRef.current = opts.onSelect;

  const [query,       setQueryRaw]   = useState("");
  const [label,       setLabel]      = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading,     setLoading]    = useState(false);
  const [quotaHit,    setQuotaHit]   = useState(false);

  // Session token — created once per "session" (reset after a selection)
  const tokenRef    = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef   = useRef(0); // tracks the most recent request to discard stale ones

  // Lazily initialise session token
  const getToken = useCallback(async () => {
    if (!tokenRef.current) {
      const { AutocompleteSessionToken } = await importLibrary("places") as any;
      tokenRef.current = new AutocompleteSessionToken();
    }
    return tokenRef.current;
  }, []);

  const resetToken = useCallback(async () => {
    const { AutocompleteSessionToken } = await importLibrary("places") as any;
    tokenRef.current = new AutocompleteSessionToken();
  }, []);

  /* Fire a suggestions request */
  const fetchSuggestions = useCallback(async (q: string) => {
    if (quotaHit) return; // never retry after a quota error
    const key = normalise(q);

    const cached = cacheGet(key);
    if (cached) {
      setSuggestions(cached);
      setLoading(false);
      return;
    }

    const reqId = ++latestRef.current;
    setLoading(true);

    try {
      const token = await getToken();
      const { AutocompleteSuggestion } = await importLibrary("places") as any;
      const { suggestions: raw } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: q,
        sessionToken: token,
        includedRegionCodes: ["KE"],
      });
      if (reqId !== latestRef.current) return; // stale — a newer request is in flight
      const results: Suggestion[] = raw ?? [];
      cacheSet(key, results);
      setSuggestions(results);
    } catch (err: any) {
      if (reqId !== latestRef.current) return;
      const msg = String(err?.message ?? err).toLowerCase();
      if (
        msg.includes("429") ||
        msg.includes("quota") ||
        msg.includes("resource_exhausted") ||
        msg.includes("exceeded")
      ) {
        setQuotaHit(true);
      }
      setSuggestions([]);
    } finally {
      if (reqId === latestRef.current) setLoading(false);
    }
  }, [getToken, quotaHit]);

  /* Debounced query watcher */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const key = normalise(query);

    if (key.length < MIN_CHARS) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    debounceRef.current = setTimeout(() => {
      fetchSuggestions(query);
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, fetchSuggestions]);

  /* Public setQuery also updates the visible label */
  const setQuery = useCallback((q: string) => {
    setQueryRaw(q);
    setLabel(q);
  }, []);

  /* Select a suggestion — resolves to LatLng */
  const select = useCallback(async (s: Suggestion) => {
    setSuggestions([]);
    setLoading(true);

    try {
      const place = s.placePrediction!.toPlace();
      await place.fetchFields({ fields: ["location", "displayName"] });
      const loc: google.maps.LatLngLiteral = {
        lat: place.location!.lat(),
        lng: place.location!.lng(),
      };
      const name: string = (place as any).displayName ?? s.placePrediction?.text?.toString() ?? "";
      setLabel(name);
      setQueryRaw("");
      // Rotate the session token — this closes the billing session
      await resetToken();
      onSelectRef.current(loc, name);
    } catch (err: any) {
      const msg = String(err?.message ?? err).toLowerCase();
      if (msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted")) {
        setQuotaHit(true);
      }
    } finally {
      setLoading(false);
    }
  }, [resetToken]);

  return { query, setQuery, suggestions, loading, quotaHit, select, setLabel, label };
}
