"use client";

import { Crosshair, MapPin, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { wemapProvider } from "../providers/wemap-provider";
import type { MapController, MapOverlay, MapViewport } from "../types/map-provider";

type Props = {
  mapEnabled: boolean;
  overlays: MapOverlay[];
  onViewportChange: (viewport: MapViewport | null) => void;
};

function LiveMap({ overlays, onViewportChange, retry }: Omit<Props, "mapEnabled"> & {
  retry: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapController | null>(null);
  const [failure, setFailure] = useState<"load" | "overlay" | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const abort = new AbortController();
    let controller: MapController | undefined;
    let unsubscribe: (() => void) | undefined;

    wemapProvider.mount(container.current, abort.signal).then((mounted) => {
      if (abort.signal.aborted) {
        mounted.destroy();
        return;
      }
      controller = mounted;
      const reportViewport = () => onViewportChange(mounted.getViewport());
      unsubscribe = mounted.onViewportChange(reportViewport);
      reportViewport();
      setMap(mounted);
    }).catch(() => {
      if (!abort.signal.aborted) setFailure("load");
    });

    return () => {
      abort.abort();
      unsubscribe?.();
      controller?.destroy();
      onViewportChange(null);
    };
  }, [onViewportChange]);

  useEffect(() => {
    if (!map) return;
    try {
      map.setOverlays(overlays);
    } catch {
      queueMicrotask(() => setFailure("overlay"));
    }
  }, [map, overlays]);

  return (
    <>
      <div ref={container} className="map-host absolute inset-0" aria-label="Bản đồ tương tác WeMap" />
      {map ? (
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <div className="flex flex-col rounded-lg border border-border bg-background p-0.5 shadow-sm">
            <Button variant="ghost" size="icon" onClick={() => map.zoomIn()} aria-label="Phóng to"><Plus /></Button>
            <Button variant="ghost" size="icon" onClick={() => map.zoomOut()} aria-label="Thu nhỏ"><Minus /></Button>
          </div>
          <Button variant="outline" size="icon" onClick={() => map.resetView()} aria-label="Về vị trí ban đầu" className="rounded-lg shadow-sm"><Crosshair /></Button>
        </div>
      ) : !failure && (
        <p role="status" className="absolute left-1/2 top-1/2 w-max max-w-[85%] -translate-1/2 rounded-lg border border-border bg-background px-4 py-3 text-sm shadow-sm">
          Đang tải bản đồ WeMap…
        </p>
      )}
      {failure && (
        <div role="alert" className="absolute bottom-9 left-1/2 w-max max-w-[90%] -translate-x-1/2 rounded-xl border border-border bg-background p-4 shadow-sm">
          <p className="mb-3 text-sm font-medium">{failure === "load" ? "Không thể tải bản đồ WeMap." : "Không thể hiển thị một lớp dữ liệu."}</p>
          <Button variant="outline" onClick={retry}>Tải lại bản đồ</Button>
        </div>
      )}
    </>
  );
}

export function MapCanvas({ mapEnabled, overlays, onViewportChange }: Props) {
  const [attempt, setAttempt] = useState(0);
  return (
    <section aria-label="Bản đồ Việt Nam" className="map-grid relative isolate min-h-[460px] overflow-hidden rounded-xl border border-border lg:min-h-[max(620px,calc(100dvh-12.25rem))]">
      {mapEnabled ? <LiveMap key={attempt} overlays={overlays} onViewportChange={onViewportChange} retry={() => setAttempt((n) => n + 1)} /> : (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div className="max-w-[18rem] rounded-2xl border border-border bg-background p-6 shadow-sm">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-muted text-primary"><MapPin aria-hidden="true" size={22} /></span>
            <h2 className="mt-4 text-base font-semibold">Bản đồ mô phỏng</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Cấu hình token WeMap để mở bản đồ tương tác.</p>
          </div>
        </div>
      )}
    </section>
  );
}
