/**
 * SearchCard — floating From/To search card for the Navigate tab.
 *
 * Uses usePlaceAutocomplete (debounced, cached, session-token-based).
 * Falls back to map-tap-to-set-destination when quota is hit.
 */

import { LocateFixed, MapPin } from "lucide-react";
import PlaceInput from "./PlaceInput";
import { usePlaceAutocomplete } from "../hooks/usePlaceAutocomplete";

type LL = google.maps.LatLngLiteral;

interface SearchCardProps {
  onFromSelect:    (loc: LL, label: string) => void;
  onToSelect:      (loc: LL, label: string) => void;
  onUseMyLocation: () => void;
  locating:        boolean;
  /** True when the map is in tap-to-set-destination mode */
  tapping:         boolean;
  /** Label of the tapped point (e.g. "12.3456, 45.6789") while confirming */
  tapLabel:        string;
  onConfirmTap:    () => void;
  onCancelTap:     () => void;
}

export default function SearchCard({
  onFromSelect,
  onToSelect,
  onUseMyLocation,
  locating,
  tapping,
  tapLabel,
  onConfirmTap,
  onCancelTap,
}: SearchCardProps) {
  const fromAc = usePlaceAutocomplete({ onSelect: onFromSelect });
  const toAc   = usePlaceAutocomplete({ onSelect: onToSelect });

  const quotaHit = fromAc.quotaHit || toAc.quotaHit;

  return (
    <div className="pn-search-card" role="search" aria-label="Route search">
      {/* From */}
      <PlaceInput
        ac={fromAc}
        placeholder="From (leave empty for my location)"
        id="nav-from"
      />

      {/* Use my location */}
      <button
        className="pn-loc-btn"
        type="button"
        onClick={() => {
          onUseMyLocation();
          fromAc.setLabel("My location");
        }}
        disabled={locating}
        aria-label="Use my current location as starting point"
      >
        <LocateFixed size={18} aria-hidden="true" />
        {locating ? "Getting location…" : "Use my location"}
      </button>

      <div className="pn-search-card__divider" role="separator" />

      {/* To */}
      {!tapping && !quotaHit && (
        <PlaceInput
          ac={toAc}
          placeholder="Where to?"
          id="nav-to"
        />
      )}

      {/* Quota hit — replace To input with tap-the-map message */}
      {quotaHit && !tapping && (
        <div className="pn-error pn-error--warn" role="alert">
          <span className="pn-error__icon" aria-hidden="true"><MapPin size={18} /></span>
          <div className="pn-error__body">
            <strong>Search limit reached for today.</strong>
            <span>Tap the map to choose your destination.</span>
          </div>
        </div>
      )}

      {/* Tap-to-set confirm UI */}
      {tapping && (
        <div className="pn-tap-confirm" role="status">
          <div className="pn-tap-confirm__label">
            <MapPin size={15} aria-hidden="true" />
            {tapLabel || "Tap the map to place your destination"}
          </div>
          {tapLabel && (
            <div className="pn-tap-confirm__actions">
              <button className="pn-btn" type="button" onClick={onCancelTap}>Cancel</button>
              <button className="pn-btn-primary" style={{ marginTop: 0, flex: 1 }} type="button" onClick={onConfirmTap}>
                Set destination
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
