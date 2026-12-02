"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Trash2, Upload, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useMapStore } from "@/stores/map-store";
import { GeoJsonImportError, layerNameFromFile, maxImportBytes, parseGeoJson } from "./geojson-import";
import { deleteCustomLayer, importCustomLayer, renameCustomLayer } from "./repository";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function useRefreshLayers() {
  const queryClient = useQueryClient();
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["layers"] }),
    queryClient.invalidateQueries({ queryKey: ["layer-geojson"] }),
  ]);
}

export function GeoJsonImportButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const setLayerVisible = useMapStore((state) => state.setLayerVisible);
  const refresh = useRefreshLayers();

  const mutation = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > maxImportBytes) throw new GeoJsonImportError("Tệp lớn hơn 10 MB.");
      const collection = parseGeoJson(await file.text());
      return importCustomLayer(layerNameFromFile(file.name), collection);
    },
    onSuccess: async (layer) => {
      setLayerVisible(layer.slug, true);
      setMessage({ kind: "success", text: `Đã nhập “${layer.name}” với ${layer.features} đối tượng.` });
      await refresh();
    },
    onError: (error) => setMessage({ kind: "error", text: errorMessage(error, "Không thể nhập GeoJSON.") }),
  });

  return (
    <div className="mt-3 space-y-2">
      <input ref={inputRef} type="file" accept=".geojson,.json,application/geo+json,application/json" className="sr-only"
        aria-label="Chọn tệp GeoJSON" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) { setMessage(null); mutation.mutate(file); }
        }} />
      <Button variant="outline" className="w-full" disabled={mutation.isPending} onClick={() => inputRef.current?.click()}>
        <Upload aria-hidden="true" /> {mutation.isPending ? "Đang nhập…" : "Nhập GeoJSON"}
      </Button>
      {message && (
        <p role={message.kind === "error" ? "alert" : "status"}
          className={message.kind === "error" ? "text-xs text-red-700" : "text-xs text-muted-foreground"}>{message.text}</p>
      )}
    </div>
  );
}

export function CustomLayerActions({ id, slug, name }: { id: string; slug: string; name: string }) {
  const [mode, setMode] = useState<"idle" | "rename" | "confirm-delete">("idle");
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const forgetLayer = useMapStore((state) => state.forgetLayer);
  const refresh = useRefreshLayers();

  const rename = useMutation({
    mutationFn: (next: string) => renameCustomLayer(id, next),
    onSuccess: async () => { setMode("idle"); await refresh(); },
    onError: (err) => setError(errorMessage(err, "Không thể đổi tên lớp.")),
  });
  const remove = useMutation({
    mutationFn: () => deleteCustomLayer(id),
    onSuccess: async () => { forgetLayer(slug); await refresh(); },
    onError: (err) => setError(errorMessage(err, "Không thể xóa lớp.")),
  });

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = draft.trim();
    if (!next || next.length > 80) { setError("Tên lớp cần từ 1 đến 80 ký tự."); return; }
    if (next === name) { setMode("idle"); return; }
    setError(null);
    rename.mutate(next);
  }

  if (mode === "rename") {
    return (
      <form onSubmit={submitRename} className="mt-2 space-y-1.5">
        <div className="flex items-center gap-1">
          <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={80} autoFocus aria-label="Tên lớp mới"
            className="h-8 min-w-0 flex-1 rounded-md border border-border px-2 text-sm outline-offset-2 focus-visible:outline-primary" />
          <Button type="submit" size="icon" variant="ghost" aria-label="Lưu tên" disabled={rename.isPending}><Check aria-hidden="true" /></Button>
          <Button size="icon" variant="ghost" aria-label="Hủy đổi tên" disabled={rename.isPending}
            onClick={() => { setMode("idle"); setDraft(name); setError(null); }}><X aria-hidden="true" /></Button>
        </div>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      </form>
    );
  }

  if (mode === "confirm-delete") {
    return (
      <div className="mt-2 space-y-1.5 rounded-md bg-red-50 p-2">
        <p className="text-xs text-red-800">Xóa vĩnh viễn lớp này và toàn bộ đối tượng của nó?</p>
        <div className="flex gap-1.5">
          <Button className="h-7 bg-red-700 px-2 text-xs hover:bg-red-800" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? "Đang xóa…" : "Xóa lớp"}
          </Button>
          <Button variant="ghost" className="h-7 px-2 text-xs" disabled={remove.isPending} onClick={() => { setMode("idle"); setError(null); }}>Hủy</Button>
        </div>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mt-1 flex gap-0.5">
      <Button variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setDraft(name); setError(null); setMode("rename"); }}>
        <Pencil aria-hidden="true" /> Đổi tên
      </Button>
      <Button variant="ghost" className="h-7 px-2 text-xs text-red-700" onClick={() => { setError(null); setMode("confirm-delete"); }}>
        <Trash2 aria-hidden="true" /> Xóa
      </Button>
    </div>
  );
}
