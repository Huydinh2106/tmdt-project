import { useId, type SVGProps } from "react";

export type IconComponentProps = Omit<SVGProps<SVGSVGElement>, "stroke" | "strokeWidth"> & {
  size?: number | string;
  stroke?: number;
};

const DEFAULT_STROKE = 1.6;

/**
 * Administrative boundary parcel polygon with internal subdivision seam and survey node.
 */
export function AdminBoundaryIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M4.5 6.5L13.5 4L19.5 8L18 17.5L10.5 20L4 15.5Z" />
      <path d="M13.5 4L11.5 12.2L18 17.5" />
      <path d="M11.5 12.2L4 15.5" />
      <circle cx="11.5" cy="12.2" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Demographics & household indicators icon (clean editorial figures).
 */
export function DemographicsIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="9.25" cy="7.5" r="3" />
      <path d="M3.5 19.5C3.5 16.3 6 14.2 9.25 14.2C12.5 14.2 15 16.3 15 19.5" />
      <circle cx="16.5" cy="8.75" r="2.2" />
      <path d="M16.2 14.4C18.6 14.7 20.5 16.6 20.5 19.5" />
    </svg>
  );
}

/**
 * Architectural Point of Interest (POI) marker with crisp geometric taper.
 */
export function PoiMarkerIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 21L17.1 14.1A6.25 6.25 0 1 0 6.9 14.1Z" />
      <circle cx="12" cy="10" r="2.15" />
    </svg>
  );
}

/**
 * H3 hexagonal spatial tessellation grid (3 interlocked pointy-top hexagons).
 */
export function H3GridIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3.9L16 6.2V10.8L12 13.1L8 10.8V6.2Z" />
      <path d="M8 10.8L12 13.1V17.7L8 20L4 17.7V13.1Z" />
      <path d="M16 10.8L20 13.1V17.7L16 20L12 17.7V13.1Z" />
    </svg>
  );
}

/**
 * Concentric trade-area buffer rings with central survey node and range tick.
 */
export function BufferZoneIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="8.75" strokeDasharray="3.1 2.4" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="12" cy="12" r="1.45" fill="currentColor" stroke="none" />
      <path d="M12 12L18.1 5.9" />
    </svg>
  );
}

/**
 * Precision survey crosshair icon for interactive map point-picking mode.
 */
export function CrosshairIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="6.75" />
      <path d="M12 2.75V6.25" />
      <path d="M12 17.75V21.25" />
      <path d="M2.75 12H6.25" />
      <path d="M17.75 12H21.25" />
      <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Personal / custom GeoJSON map layer icon (stacked spatial planes + add mark).
 */
export function CustomLayerIcon({ size = 16, stroke = DEFAULT_STROKE, ...props }: IconComponentProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3 8.5L11 4.5L19 8.5L11 12.5Z" />
      <path d="M3 13L11 17L14.2 15.4" />
      <path d="M18 14.5V20.5" />
      <path d="M15 17.5H21" />
    </svg>
  );
}

/**
 * Signature brand emblem for WebGIS AI:
 * Faceted hexagonal map-pin mark fusing deep navy & emerald spatial facets,
 * a luminous four-pointed AI compass star, and an upper-right orbital radar dot.
 */
export function WebgisAiIcon({
  size = 18,
  tone = "brand",
  ...props
}: Omit<IconComponentProps, "stroke"> & { tone?: "brand" | "mono" }) {
  const uid = useId();
  const leftDeep = `${uid}-ld`;
  const leftTop = `${uid}-lt`;
  const rightDeep = `${uid}-rd`;
  const rightTop = `${uid}-rt`;

  if (tone === "mono") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        aria-hidden="true"
        {...props}
      >
        <path
          d="M32 4.5L11.5 16.5V40.5L15.8 43L32 59.5L48.2 43L52.5 40.5V16.5Z"
          stroke="currentColor"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <path
          d="M32 17L35 26.5L44.8 29.5L35 32.5L32 42L29 32.5L19.2 29.5L29 26.5Z"
          fill="currentColor"
        />
        <circle cx="44" cy="18.2" r="2.7" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <defs>
        <linearGradient id={leftDeep} x1="12" y1="16" x2="32" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#132b3f" />
          <stop offset="100%" stopColor="#0a1927" />
        </linearGradient>
        <linearGradient id={leftTop} x1="14" y1="12" x2="32" y2="29.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e3c54" />
          <stop offset="100%" stopColor="#132b3e" />
        </linearGradient>
        <linearGradient id={rightDeep} x1="52" y1="18" x2="32" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0ea07d" />
          <stop offset="100%" stopColor="#067157" />
        </linearGradient>
        <linearGradient id={rightTop} x1="32" y1="4" x2="53" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16b890" />
          <stop offset="100%" stopColor="#0a9472" />
        </linearGradient>
      </defs>
      <path d="M32 3.5L10.5 16V41L15.2 43.7L32 60.5Z" fill={`url(#${leftDeep})`} />
      <path d="M32 3.5L10.5 16L32 29.5Z" fill={`url(#${leftTop})`} />
      <path d="M32 3.5L53.5 16V41L48.8 43.7L32 60.5Z" fill={`url(#${rightDeep})`} />
      <path d="M32 3.5L53.5 16L32 29.5Z" fill={`url(#${rightTop})`} />
      <path
        d="M32 13A16.5 16.5 0 0 1 40.74 15.51"
        stroke="#ffffff"
        strokeWidth="2.9"
        strokeLinecap="butt"
      />
      <circle cx="44.07" cy="18.25" r="2.85" fill="#ffffff" />
      <path
        d="M46.57 21.75A16.5 16.5 0 0 1 48.5 29.5"
        stroke="#ffffff"
        strokeWidth="2.9"
        strokeLinecap="butt"
      />
      <path
        d="M32 16.5L35.1 26.4L45.5 29.5L35.1 32.6L32 42.5L28.9 32.6L18.5 29.5L28.9 26.4Z"
        fill="#ffffff"
      />
    </svg>
  );
}

/**
 * Clean monochrome Google "G" mark for the OAuth button.
 */
export function GoogleMarkIcon({ size = 16, ...props }: Omit<IconComponentProps, "stroke">) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      <path d="M21.35 11.1H12v2.98h5.35c-.24 1.38-1.45 4.04-5.35 4.04-3.22 0-5.85-2.67-5.85-5.96s2.63-5.96 5.85-5.96c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.64 14.55 2.7 12 2.7 6.86 2.7 2.7 6.86 2.7 12s4.16 9.3 9.3 9.3c5.37 0 8.93-3.77 8.93-9.08 0-.61-.07-1.08-.15-1.54z" />
    </svg>
  );
}
