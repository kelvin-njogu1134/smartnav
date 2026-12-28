/**
 * SearchCard — floating card with From / To autocomplete inputs
 * and a "Use my location" button that fills the From field.
 *
 * The two ref divs (fromBox, toBox) are owned by App.tsx because the
 * PlaceAutocompleteElement web components must survive re-renders.
 * This component never unmounts those divs.
 */

import { LocateFixed } from "lucide-react";

interface SearchCardProps {
  fromBoxRef: React.RefObject<HTMLDivElement | null>;
  toBoxRef:   React.RefObject<HTMLDivElement | null>;
  /** Called when the user taps "Use my location" */
  onUseMyLocation: () => void;
  locating: boolean;
}

export default function SearchCard({
  fromBoxRef,
  toBoxRef,
  onUseMyLocation,
  locating,
}: SearchCardProps) {
  return (
    <div className="pn-search-card" role="search" aria-label="Route search">
      {/* From row */}
      <div ref={fromBoxRef} />

      {/* Use my location */}
      <button
        className="pn-loc-btn"
        type="button"
        onClick={onUseMyLocation}
        disabled={locating}
        aria-label="Use my current location as starting point"
      >
        <LocateFixed size={18} aria-hidden="true" />
        {locating ? "Getting location…" : "Use my location"}
      </button>

      <div className="pn-search-card__divider" role="separator" />

      {/* To row */}
      <div ref={toBoxRef} />
    </div>
  );
}
