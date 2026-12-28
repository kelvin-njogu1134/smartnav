/**
 * Penya logo mark — an arrow passing through a narrow gap in a wall.
 * Used in Splash, favicon, and manifest icons.
 */
interface LogoProps {
  size?: number;
  className?: string;
}

export default function Logo({ size = 48, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Penya logo"
      role="img"
      className={className}
    >
      {/* Left wall block */}
      <rect x="2" y="18" width="13" height="12" rx="2" fill="#FFD23F" />
      {/* Right wall block */}
      <rect x="33" y="18" width="13" height="12" rx="2" fill="#FFD23F" />
      {/* Arrow shaft passing through the gap */}
      <rect x="14" y="22" width="20" height="4" rx="2" fill="#0B5D3B" />
      {/* Arrowhead */}
      <path d="M31 16 L46 24 L31 32 Z" fill="#0B5D3B" />
    </svg>
  );
}
