"use client";

import { Grid2X2, Layers3, MapPin, ScanLine, Search, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useMapStore } from "@/stores/map-store";
import { layerColors, type LayerDefinition } from "./catalog";
import { CustomLayerActions, GeoJsonImportButton } from "./custom-layer-controls";

const icons = { admin: ScanLine, demographics: Users, poi: MapPin, h3: Grid2X2, custom: Layers3 };

function searchText(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d");
}

export type LayerState = "loading" | "error" | "empty" | "visible";

export function LayerPanel({ layers, ready, states, pending, error, retry, canManage }: {
  layers: LayerDefinition[];
  canManage: boolean;
  ready: boolean;
  states: ReadonlyMap<string, LayerState>;
  pending: boolean;
  error: boolean;
  retry: () => void;
}) {
  const [filter, setFilter] = useState("");
  const visibleLayers = useMapStore((state) => state.visibleLayers);
  const setLayerVisible = useMapStore((state) => state.setLayerVisible);
  const filtered = layers.filter((layer) => searchText(layer.name).includes(searchText(filter.trim())));

  return (
    <aside aria-labelledby="layers-heading" className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="border-b border-border px-4 py-4">
        <h2 id="layers-heading" className="flex items-center gap-2.5 text-[0.95rem] font-semibold"><Layers3 size={18} className="text-primary" aria-hidden="true" /> Lớp dữ liệu</h2>
      </div>
      <div className="p-4">
        <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-slate-50 px-2.5 text-muted-foreground focus-within:border-primary">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Tìm lớp dữ liệu" aria-label="Tìm lớp dữ liệu" className="min-w-0 flex-1 text-sm outline-none" />
        </label>
        {canManage && <GeoJsonImportButton />}
        {pending && <p role="status" className="mt-4 text-sm text-muted-foreground">Đang tải danh mục lớp…</p>}
        {error && <div className="mt-4 space-y-2"><p role="alert" className="text-sm text-red-700">Không thể tải danh mục lớp.</p><Button variant="outline" onClick={retry}>Thử lại</Button></div>}
        {!pending && !error && filtered.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{filter.trim() ? "Không tìm thấy lớp phù hợp." : "Danh mục chưa có lớp dữ liệu."}</p>}
        <ul className="mt-4 divide-y divide-border">
          {filtered.map(({ id, slug, name, description, kind }) => {
            const Icon = icons[kind];
            const state = states.get(slug);
            return (
              <li key={slug} className="py-3.5 first:pt-0">
                <div className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted" style={{ color: layerColors[kind] }}><Icon size={16} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                  <label className="grid gap-1 text-sm leading-snug">
                    <span className="flex items-start justify-between gap-2 font-medium">
                      {name}
                      <input type="checkbox" className="size-4 shrink-0 accent-primary disabled:opacity-40" aria-label={name} checked={visibleLayers[slug] ?? (slug === "dia-gioi" && ready)} disabled={!ready} onChange={(event) => setLayerVisible(slug, event.target.checked)} />
                    </span>
                    <span className="text-xs leading-relaxed text-muted-foreground">{description}</span>
                    {state === "loading" && <span role="status" className="text-xs text-muted-foreground">Đang tải lớp…</span>}
                    {state === "error" && <span role="alert" className="text-xs text-red-700">Lỗi tải lớp. Bật lại để thử.</span>}
                    {state === "empty" && <span className="text-xs text-muted-foreground">Trống trong vùng đang xem.</span>}
                  </label>
                  {canManage && kind === "custom" && id && <CustomLayerActions key={name} id={id} slug={slug} name={name} />}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
