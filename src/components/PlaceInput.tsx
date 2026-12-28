/**
 * PlaceInput — text field + suggestion dropdown backed by usePlaceAutocomplete.
 *
 * Renders a plain <input>, a dropdown list of suggestions, and
 * "Powered by Google" attribution beneath the list.
 *
 * The parent controls the hook instance and passes it in as `ac`.
 * This keeps state ownership at the right level (App or TrafficTab).
 */

import type { UsePlaceAutocompleteResult } from "../hooks/usePlaceAutocomplete";

interface PlaceInputProps {
  ac: UsePlaceAutocompleteResult;
  placeholder: string;
  id: string;
  /** Shown below the confirmed label when a place has been selected. */
  confirmedHint?: string;
}

export default function PlaceInput({ ac, placeholder, id, confirmedHint }: PlaceInputProps) {
  const listId = `${id}-list`;
  const showList = ac.suggestions.length > 0 && ac.query.length > 0;

  return (
    <div className="pi-wrap" style={{ position: "relative" }}>
      <input
        id={id}
        className="pi-input"
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={ac.query !== "" ? ac.query : ac.label}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-label={placeholder}
        onChange={(e) => ac.setQuery(e.target.value)}
        onFocus={(e) => {
          // Clear the confirmed label when the user starts typing again
          if (ac.query === "" && ac.label !== "") {
            ac.setQuery("");
          }
          e.target.select();
        }}
      />
      {ac.loading && (
        <span className="pi-spinner" aria-hidden="true" />
      )}

      {showList && (
        <div className="pi-dropdown" role="listbox" id={listId} aria-label="Suggestions">
          {ac.suggestions.map((s, i) => {
            const text = s.placePrediction?.text?.toString() ?? "";
            const main = s.placePrediction?.mainText?.toString() ?? text;
            const secondary = s.placePrediction?.secondaryText?.toString() ?? "";
            return (
              <button
                key={i}
                type="button"
                role="option"
                aria-selected={false}
                className="pi-suggestion"
                onMouseDown={(e) => {
                  // mousedown fires before blur — prevent input blur eating the click
                  e.preventDefault();
                  ac.select(s);
                }}
              >
                <span className="pi-suggestion__main">{main}</span>
                {secondary && <span className="pi-suggestion__secondary">{secondary}</span>}
              </button>
            );
          })}
          {/* Required Google attribution when showing suggestions */}
          <div className="pi-powered" aria-label="Powered by Google">
            <svg height="14" viewBox="0 0 272 92" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
              <path fill="#4285F4" d="M115.75 47.18c0 12.77-9.99 22.18-22.25 22.18s-22.25-9.41-22.25-22.18C71.25 34.32 81.24 25 93.5 25s22.25 9.32 22.25 22.18zm-9.74 0c0-7.98-5.79-13.44-12.51-13.44S80.99 39.2 80.99 47.18c0 7.9 5.79 13.44 12.51 13.44s12.51-5.55 12.51-13.44z"/>
              <path fill="#EA4335" d="M163.75 47.18c0 12.77-9.99 22.18-22.25 22.18s-22.25-9.41-22.25-22.18c0-12.85 9.99-22.18 22.25-22.18s22.25 9.32 22.25 22.18zm-9.74 0c0-7.98-5.79-13.44-12.51-13.44s-12.51 5.46-12.51 13.44c0 7.9 5.79 13.44 12.51 13.44s12.51-5.55 12.51-13.44z"/>
              <path fill="#FBBC05" d="M209.75 26.34v39.82c0 16.38-9.66 23.07-21.08 23.07-10.75 0-17.22-7.19-19.66-13.07l8.48-3.53c1.51 3.61 5.21 7.87 11.17 7.87 7.31 0 11.84-4.51 11.84-13v-3.19h-.34c-2.18 2.69-6.38 5.04-11.68 5.04-11.09 0-21.25-9.66-21.25-22.09 0-12.52 10.16-22.26 21.25-22.26 5.29 0 9.49 2.35 11.68 4.96h.34v-3.61h9.25zm-8.56 20.92c0-7.81-5.21-13.52-11.84-13.52-6.72 0-12.35 5.71-12.35 13.52 0 7.73 5.63 13.36 12.35 13.36 6.63 0 11.84-5.63 11.84-13.36z"/>
              <path fill="#4285F4" d="M225 3v65h-9.5V3h9.5z"/>
              <path fill="#34A853" d="M262.02 54.48l7.56 5.04c-2.44 3.61-8.32 9.83-18.48 9.83-12.6 0-22.01-9.74-22.01-22.18 0-13.19 9.49-22.18 20.92-22.18 11.51 0 17.14 9.16 18.98 14.11l1.01 2.52-29.65 12.28c2.27 4.45 5.8 6.72 10.75 6.72 4.96 0 8.4-2.44 10.92-6.14zm-23.27-7.98l19.82-8.23c-1.09-2.77-4.37-4.70-8.23-4.70-4.95 0-11.84 4.37-11.59 12.93z"/>
              <path fill="#EA4335" d="M35.29 41.41V32h31.09c.31 1.55.47 3.38.47 5.37 0 6.68-1.83 14.93-7.74 20.84-5.74 5.99-13.07 9.16-22.83 9.16C16.95 67.37 1 52 1 32.5 1 13 16.95 1 36.28 1c10.08 0 17.26 3.95 22.65 9.08l-6.38 6.38c-3.87-3.63-9.12-6.45-16.27-6.45-13.29 0-23.69 10.71-23.69 24s10.4 24 23.69 24c8.62 0 13.52-3.46 16.67-6.61 2.55-2.55 4.23-6.19 4.89-11.17l-21.55.18z"/>
            </svg>
          </div>
        </div>
      )}

      {confirmedHint && !ac.query && ac.label && (
        <div className="pi-confirmed-hint">{confirmedHint}</div>
      )}
    </div>
  );
}
