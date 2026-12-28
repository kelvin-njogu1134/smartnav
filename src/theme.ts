/**
 * Penya design tokens.
 * Import this in components and hooks — never hardcode colours elsewhere.
 */

export const colors = {
  green:     "#0B5D3B",
  greenDark: "#084D30",
  greenLight:"#EEF7F2",
  yellow:    "#FFD23F",
  yellowDark:"#E6B800",
  ink:       "#10231A",
  inkLight:  "#2E4A3A",
  offWhite:  "#F5F7F5",
  white:     "#FFFFFF",
  grey:      "#9AA5A0",
  greyLight: "#E8EFEB",
  red:       "#D93025",
  overlay:   "rgba(16,35,26,0.55)",
} as const;

export const font = {
  family: "'Overpass', system-ui, sans-serif",
  regular: 400,
  semibold: 600,
  extrabold: 800,
} as const;

export const radius = {
  sm: "8px",
  md: "12px",
  lg: "16px",
  xl: "20px",
  full: "9999px",
} as const;

export const shadow = {
  card: "0 4px 20px rgba(16,35,26,0.14)",
  sheet:"0 -6px 24px rgba(16,35,26,0.14)",
  sign: "0 6px 24px rgba(16,35,26,0.30)",
} as const;

/** Minimum touch target height per WCAG 2.5.5 */
export const minTouch = "48px";
