import Link from "next/link";
import { AppLogo, type AppLogoTone } from "./app-logo";

export function Brand({ tone = "brand" }: { tone?: AppLogoTone }) {
  return (
    <Link
      href="/"
      className="inline-flex w-fit items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <AppLogo size={34} tone={tone} className="shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-tight">WebGIS</span>
        <span
          className={
            tone === "inverse"
              ? "mt-0.5 text-[11px] font-medium text-[#b8d3cf]"
              : "mt-0.5 text-[11px] font-medium text-muted-foreground"
          }
        >
          Thị trường Việt Nam
        </span>
      </span>
    </Link>
  );
}
