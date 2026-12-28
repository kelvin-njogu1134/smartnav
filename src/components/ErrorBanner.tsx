/**
 * ErrorBanner — categorised status messages with a next-step hint.
 *
 * Covers every failure the app can produce:
 *   map-load-fail | invalid-key | quota | no-internet
 *   location-denied | location-timeout | no-route | gps-lost | rerouting
 *
 * Pass kind="info" for neutral status (e.g. "Checking traffic…").
 */

import { AlertTriangle, WifiOff, KeyRound, Ban, MapPinOff, Navigation, Info } from "lucide-react";

export type ErrorKind =
  | "map-load-fail"
  | "invalid-key"
  | "quota"
  | "no-internet"
  | "location-denied"
  | "location-timeout"
  | "no-route"
  | "gps-lost"
  | "rerouting"
  | "info";

interface ErrorBannerProps {
  kind: ErrorKind;
  /** Override the default message for this kind. */
  message?: string;
}

interface Config {
  icon: React.ReactNode;
  variant: "error" | "warn" | "info";
  heading: string;
  hint: React.ReactNode;
}

const SIZE = 18;

const configs: Record<ErrorKind, Config> = {
  "map-load-fail": {
    icon: <WifiOff size={SIZE} />,
    variant: "error",
    heading: "Map did not load.",
    hint: "Check your internet connection, then reload the page.",
  },
  "invalid-key": {
    icon: <KeyRound size={SIZE} />,
    variant: "error",
    heading: "API key problem.",
    hint: (
      <>
        The Google Maps key is missing or restricted.{" "}
        <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">
          Check the key in Google Cloud Console.
        </a>
      </>
    ),
  },
  "quota": {
    icon: <Ban size={SIZE} />,
    variant: "warn",
    heading: "Daily request limit reached.",
    hint: "The free quota for this key has been used up. Try again after midnight (EAT), or upgrade the key.",
  },
  "no-internet": {
    icon: <WifiOff size={SIZE} />,
    variant: "error",
    heading: "No internet connection.",
    hint: "Connect to mobile data or Wi-Fi, then try again.",
  },
  "location-denied": {
    icon: <MapPinOff size={SIZE} />,
    variant: "warn",
    heading: "Location access denied.",
    hint: 'Allow location in your browser settings, or type a starting point in the "From" field.',
  },
  "location-timeout": {
    icon: <MapPinOff size={SIZE} />,
    variant: "warn",
    heading: "Could not get your location.",
    hint: 'GPS timed out. Move to an open area or type a starting point in the "From" field.',
  },
  "no-route": {
    icon: <AlertTriangle size={SIZE} />,
    variant: "warn",
    heading: "No driving route found.",
    hint: "Check the destination address. Some areas may not have a driveable route.",
  },
  "gps-lost": {
    icon: <Navigation size={SIZE} />,
    variant: "warn",
    heading: "GPS signal lost.",
    hint: "Move to an open area. Navigation will resume when the signal returns.",
  },
  "rerouting": {
    icon: <Navigation size={SIZE} />,
    variant: "info",
    heading: "Rerouting…",
    hint: "You left the route. Finding a new path.",
  },
  "info": {
    icon: <Info size={SIZE} />,
    variant: "info",
    heading: "",
    hint: "",
  },
};

export default function ErrorBanner({ kind, message }: ErrorBannerProps) {
  const cfg = configs[kind];
  const variantClass = cfg.variant === "error"
    ? "pn-error"
    : cfg.variant === "warn"
    ? "pn-error pn-error--warn"
    : "pn-error pn-error--info";

  return (
    <div className={variantClass} role={cfg.variant === "error" ? "alert" : "status"} aria-live="polite">
      <span className="pn-error__icon" aria-hidden="true">{cfg.icon}</span>
      <div className="pn-error__body">
        {cfg.heading && <strong>{message ?? cfg.heading}</strong>}
        {cfg.hint && <span>{cfg.hint}</span>}
      </div>
    </div>
  );
}
