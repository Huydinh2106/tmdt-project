import type { SVGProps } from "react";

export type AppLogoTone = "brand" | "inverse" | "mono";

export type AppLogoProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number;
  tone?: AppLogoTone;
};

const TONE_FILLS: Record<AppLogoTone, { parcel: string; focal: string }> = {
  brand: { parcel: "#0f2536", focal: "#006c63" },
  inverse: { parcel: "#e8f2f5", focal: "#27b89c" },
  mono: { parcel: "currentColor", focal: "currentColor" },
};

/**
 * Vectorized geometric brand mark for WebGIS Thị trường Việt Nam.
 * Derived from Concept C1 (chamfered administrative boundary parcels + focal market pinpoint).
 */
export function AppLogo({ size = 32, tone = "brand", className, ...props }: AppLogoProps) {
  const fills = TONE_FILLS[tone];
  const parcelOpacity = tone === "mono" ? 0.52 : 1;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <g fill={fills.parcel} fillOpacity={parcelOpacity}>
        <path d="M4 10L10 4L13.7 4L31.3 21.9L19.8 33.6L4 37.5Z" />
        <path d="M20.4 4L54 4L60 10L60 12.4L34.7 18.3Z" />
        <path d="M4 42.4L22.4 37.9L41.7 60L10 60L4 54Z" />
      </g>
      <path
        fill={fills.focal}
        fillRule="evenodd"
        clipRule="evenodd"
        d="M25.7 34.7L38 22L60 17L60 54L54 60L47.8 60ZM52.07 36.05A6.95 6.95 0 1 0 39.37 36.05C40.67 38.97 43.32 40.9 45.72 43C48.12 40.9 50.77 38.97 52.07 36.05ZM42.34 33.22A3.38 3.38 0 1 0 49.1 33.22A3.38 3.38 0 1 0 42.34 33.22Z"
      />
    </svg>
  );
}
