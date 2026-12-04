import type { SVGProps } from "react";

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
