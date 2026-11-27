import Link from "next/link";
import { MapPinned } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" className="inline-flex w-fit items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
      <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><MapPinned size={20} aria-hidden="true" /></span>
      <span className="text-base font-bold tracking-tight">WebGIS Thị trường</span>
    </Link>
  );
}
