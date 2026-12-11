"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  CheckIcon,
  CloseIcon,
  CustomLayerIcon,
  DownloadIcon,
  LayersIcon,
  PencilIcon,
  SlidersIcon,
  SpinnerIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/icons";
import {
  GuestPromptCard,
  PanelSearchInput,
  PanelShell,
  PanelStatusBanner,
} from "@/components/workspace-panel/panel-primitives";
import { layerColors, type LayerDefinition } from "@/features/layers/catalog";
import { searchText } from "@/features/layers/geojson";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import type { Json } from "@/lib/supabase/database.types";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { LayerColorPicker } from "./color-picker";
import { csvTextToPointCollection, decodeTextFile } from "./csv-import";
import {
  deleteOwnCustomLayer,
  downloadGeoJson,
  exportOwnCustomLayer,
  importOwnCustomLayer,
  listOwnCustomLayers,
  MAX_CUSTOM_GEOJSON_BYTES,
  MAX_CUSTOM_GEOJSON_FEATURES,
  renameOwnCustomLayer,
  setOwnCustomLayerColor,
  validateGeoJsonCollectionText,
} from "./repository";

const number = new Intl.NumberFormat("vi-VN");
const dateFmt = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

const defaultCustomColor = layerColors.custom;

function isCsvFile(file: File) {
  return /\.csv$/i.test(file.name) || file.type === "text/csv";
}

function defaultNameFromFilename(fileName: string): string {
  return fileName
    .replace(/\.((geo)?json|csv)$/i, "")
    .replace(/[_-]+/g, " ")
    .trim()
    .slice(0, 80);
}

export function CustomLayersPanel({ userId, configured, onNavigateTab }: FeaturePanelProps) {
  const queryClient = useQueryClient();
  const settings = useMapStore((state) => state.layerSettings);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const selection = useMapStore((state) => state.selection);
  const setSelection = useMapStore((state) => state.setSelection);

  const [filterQuery, setFilterQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [layerName, setLayerName] = useState("");
  const [stagedCollection, setStagedCollection] = useState<{
    fileName: string;
    featureCount: number;
    collection: Json;
    note?: string;
  } | null>(null);
  const [importColor, setImportColor] = useState(defaultCustomColor);
  const [colorDrafts, setColorDrafts] = useState<Record<string, string>>({});
  const colorTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyLayerId, setBusyLayerId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "info" | "danger"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canQuery = Boolean(userId && configured);

  useEffect(() => {
    const timers = colorTimers.current;
    return () => Object.values(timers).forEach(clearTimeout);
  }, []);

  const ownLayers = useQuery({
    queryKey: ["custom-layers", userId],
    queryFn: ({ signal }) => listOwnCustomLayers(userId!, signal),
    enabled: canQuery,
  });

  const layers = useMemo(() => ownLayers.data ?? [], [ownLayers.data]);
  const filteredLayers = useMemo(() => {
    const q = searchText(filterQuery.trim());
    if (!q) return layers;
    return layers.filter(
      (layer) => searchText(layer.name).includes(q) || searchText(layer.description).includes(q),
    );
  }, [filterQuery, layers]);

  async function refreshLayerQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["custom-layers", userId] }),
      queryClient.invalidateQueries({ queryKey: ["layers", userId] }),
      queryClient.invalidateQueries({ queryKey: ["layer-geojson", userId] }),
    ]);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) await processFile(file);
  }

  async function processFile(file: File) {
    setFeedback(null);
    const resetPicker = () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    };

    if (file.size > MAX_CUSTOM_GEOJSON_BYTES) {
      setStagedCollection(null);
      setFeedback({ tone: "danger", text: "Tệp vượt quá giới hạn 5 MB. Hãy rút gọn dữ liệu trước khi tải lên." });
      resetPicker();
      return;
    }

    try {
      const rawText = decodeTextFile(await file.arrayBuffer());
      if (isCsvFile(file)) {
        const csv = csvTextToPointCollection(rawText, MAX_CUSTOM_GEOJSON_FEATURES);
        setStagedCollection({
          fileName: file.name,
          featureCount: csv.featureCount,
          collection: csv.collection as unknown as Json,
          note: `cột kinh độ “${csv.longitudeColumn}”, vĩ độ “${csv.latitudeColumn}”`,
        });
      } else {
        const { collection, featureCount } = validateGeoJsonCollectionText(rawText);
        setStagedCollection({ fileName: file.name, featureCount, collection });
      }
      if (!layerName.trim()) {
        setLayerName(defaultNameFromFilename(file.name) || "Lớp dữ liệu riêng");
      }
    } catch (err) {
      setStagedCollection(null);
      setFeedback({
        tone: "danger",
        text: err instanceof Error ? err.message : "Không đọc được tệp đã chọn.",
      });
      resetPicker();
    }
  }

  async function handleImportSubmit(event: FormEvent) {
    event.preventDefault();
    if (importing || !stagedCollection) return;
    setFeedback(null);
    setImporting(true);
    try {
      const created = await importOwnCustomLayer(layerName, stagedCollection.collection);
      let colorFailed = false;
      if (importColor !== defaultCustomColor) {
        try {
          await setOwnCustomLayerColor(created.id, importColor);
        } catch {
          colorFailed = true;
        }
      }
      setLayerSetting(created.slug, { visible: true, opacity: 1 });
      await refreshLayerQueries();
      if (created.bbox) {
        focusBounds(created.bbox, { maxZoom: 15 });
      }
      setStagedCollection(null);
      setLayerName("");
      setImportColor(defaultCustomColor);
      setImportOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFeedback({
        tone: colorFailed ? "danger" : "info",
        text: `Đã nhập lớp "${created.name}" (${number.format(created.features)} đối tượng).${colorFailed ? " Chưa lưu được màu, hãy đổi màu lại trong phần chi tiết của lớp." : ""}`,
      });
    } catch (err) {
      setFeedback({
        tone: "danger",
        text: err instanceof Error ? err.message : "Nhập lớp dữ liệu thất bại.",
      });
    } finally {
      setImporting(false);
    }
  }

  // Xem trước màu ngay, lưu lên server sau khi người dùng ngừng kéo bảng màu một chút.
  /** Đổi màu ngay trên bản đồ (cache danh mục lớp) trước khi lưu xong vào DB. */
  function previewLayerColor(slug: string, color: string | null) {
    queryClient.setQueryData<LayerDefinition[]>(["layers", userId], (prev) =>
      prev?.map((item) => (item.slug === slug ? { ...item, color } : item)),
    );
  }

  function handleColorChange(layerId: string, slug: string, color: string) {
    setColorDrafts((prev) => ({ ...prev, [layerId]: color }));
    previewLayerColor(slug, color === defaultCustomColor ? null : color);
    clearTimeout(colorTimers.current[layerId]);
    colorTimers.current[layerId] = setTimeout(() => {
      void (async () => {
        try {
          await setOwnCustomLayerColor(layerId, color === defaultCustomColor ? null : color);
          await refreshLayerQueries();
        } catch (err) {
          await refreshLayerQueries();
          setFeedback({ tone: "danger", text: err instanceof Error ? err.message : "Đổi màu lớp thất bại." });
        } finally {
          setColorDrafts((prev) => {
            const next = { ...prev };
            if (next[layerId] === color) delete next[layerId];
            return next;
          });
        }
      })();
    }, 400);
  }

  async function handleExport(layerId: string, name: string) {
    if (exportingId) return;
    setFeedback(null);
    setExportingId(layerId);
    try {
      downloadGeoJson(await exportOwnCustomLayer(layerId), name);
    } catch (err) {
      setFeedback({ tone: "danger", text: err instanceof Error ? err.message : "Xuất lớp thất bại." });
    } finally {
      setExportingId(null);
    }
  }

  async function handleSaveRename(layerId: string) {
    if (busyLayerId) return;
    const clean = renameDraft.trim();
    if (!clean) return;
    setFeedback(null);
    setBusyLayerId(layerId);
    try {
      await renameOwnCustomLayer(layerId, clean);
      setRenamingId(null);
      await refreshLayerQueries();
    } catch (err) {
      setFeedback({
        tone: "danger",
        text: err instanceof Error ? err.message : "Đổi tên lớp thất bại.",
      });
    } finally {
      setBusyLayerId(null);
    }
  }

  async function handleConfirmDelete(layerId: string, slug: string) {
    if (busyLayerId) return;
    setFeedback(null);
    setBusyLayerId(layerId);
    try {
      await deleteOwnCustomLayer(layerId);
      if (selection?.layerId === slug) {
        setSelection(null);
      }
      setConfirmDeleteId(null);
      await refreshLayerQueries();
    } catch (err) {
      setFeedback({
        tone: "danger",
        text: err instanceof Error ? err.message : "Xóa lớp cá nhân thất bại.",
      });
    } finally {
      setBusyLayerId(null);
    }
  }

  if (!configured || !userId) {
    return (
      <PanelShell>
        <GuestPromptCard
          configured={configured}
          icon={CustomLayerIcon}
          title="Lớp dữ liệu GeoJSON cá nhân"
          description="Đăng nhập để tải lên tệp GeoJSON riêng (điểm, tuyến, vùng), bật/tắt hiển thị và quản lý cô lập theo tài khoản."
        />
      </PanelShell>
    );
  }

  return (
    <PanelShell
      stickyTop={
        <>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.36rem", minWidth: 0 }}>
            <button
              type="button"
              className="gis-primary-button gis-compact-button"
              style={{ flex: "1 1 9.5rem", minWidth: 0, minHeight: "2.02rem", padding: "0 0.68rem", whiteSpace: "nowrap" }}
              aria-expanded={importOpen}
              onClick={() => {
                setFeedback(null);
                setImportOpen((prev) => !prev);
              }}
            >
              <UploadIcon size={14} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                {importOpen ? "Đóng khung nhập tệp" : "Tải lên tệp"}
              </span>
            </button>

            <button
              type="button"
              className="gis-neutral-button gis-compact-button"
              style={{ flex: "0 0 auto", minHeight: "2.02rem", padding: "0 0.64rem", whiteSpace: "nowrap" }}
              title="Mở bảng xếp thứ tự toàn bộ lớp bản đồ"
              onClick={() => onNavigateTab("layers")}
            >
              <LayersIcon size={14} />
              <span>Thứ tự lớp</span>
            </button>
          </div>

          {layers.length > 3 && (
            <PanelSearchInput
              name="custom-layer-filter"
              ariaLabel="Lọc lớp cá nhân theo tên"
              placeholder="Lọc nhanh lớp cá nhân…"
              value={filterQuery}
              onChange={setFilterQuery}
              onClear={() => setFilterQuery("")}
            />
          )}
        </>
      }
    >
      {feedback && (
        <PanelStatusBanner
          tone={feedback.tone}
          message={feedback.text}
          actions={
            <button type="button" className="gis-text-button" onClick={() => setFeedback(null)}>
              Đóng
            </button>
          }
        />
      )}

      {importOpen && (
        <form
          onSubmit={(event) => void handleImportSubmit(event)}
          className="gis-chart-card"
          style={{ display: "grid", gap: "0.56rem" }}
        >
          <div className="gis-filter-form">
            <label
              className="focus-within:ring-2 focus-within:ring-[var(--gis-accent)]"
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragOver(false);
                const file = event.dataTransfer.files?.[0];
                if (file) void processFile(file);
              }}
              style={{
                display: "grid",
                justifyItems: "center",
                gap: "0.28rem",
                padding: "0.85rem 0.6rem",
                borderRadius: "0.75rem",
                border: `1.5px dashed ${dragOver || stagedCollection ? "var(--gis-accent)" : "var(--gis-border, rgb(0 0 0 / 0.18))"}`,
                background: dragOver ? "color-mix(in srgb, var(--gis-accent) 8%, transparent)" : "transparent",
                textAlign: "center",
                cursor: "pointer",
              }}
            >
              <UploadIcon size={20} style={{ color: "var(--gis-accent)" }} />
              <span style={{ fontSize: "0.78rem", fontWeight: 650, color: "var(--gis-text)" }}>
                {stagedCollection ? stagedCollection.fileName : "Bấm để chọn tệp hoặc kéo thả vào đây"}
              </span>
              <span style={{ fontSize: "0.66rem", color: "var(--gis-muted)" }}>
                {stagedCollection ? "Bấm để chọn tệp khác" : "GeoJSON hoặc CSV điểm · WGS84 · tối đa 5 MB"}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept=".geojson,.json,.csv,application/geo+json,application/json,text/csv"
                onChange={(event) => void handleFileChange(event)}
              />
            </label>

            {stagedCollection ? (
              <p className="gis-small-note" style={{ color: "var(--gis-accent)", fontWeight: 600 }}>
                Đã đọc hợp lệ {number.format(stagedCollection.featureCount)} đối tượng từ {stagedCollection.fileName}
                {stagedCollection.note ? ` (${stagedCollection.note})` : ""}.
              </p>
            ) : (
              <p className="gis-small-note">
                CSV cần cột kinh độ (<code>longitude</code>, <code>lon</code>, <code>kinh độ</code>) và vĩ độ
                (<code>latitude</code>, <code>lat</code>, <code>vĩ độ</code>); các cột khác thành thuộc tính của điểm.
              </p>
            )}

            <label>
              <span>Tên hiển thị của lớp</span>
              <span className="gis-field">
                <input
                  type="text"
                  maxLength={80}
                  required
                  placeholder="Ví dụ: Mặt bằng khảo sát Q1…"
                  value={layerName}
                  onChange={(event) => setLayerName(event.target.value)}
                />
              </span>
            </label>

            <div style={{ display: "grid", gap: "0.3rem" }}>
              <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "var(--gis-muted)" }}>Màu hiển thị</span>
              <LayerColorPicker label="Màu hiển thị của lớp mới" value={importColor} onChange={setImportColor} disabled={importing} />
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.4rem" }}>
            <button
              type="button"
              className="gis-neutral-button gis-compact-button"
              style={{ minHeight: "1.94rem", padding: "0 0.72rem" }}
              disabled={importing}
              onClick={() => {
                setImportOpen(false);
                setStagedCollection(null);
                setLayerName("");
                setImportColor(defaultCustomColor);
              }}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="gis-primary-button gis-compact-button"
              style={{ flex: "none", minHeight: "1.94rem", padding: "0 0.84rem" }}
              disabled={importing || !stagedCollection || !layerName.trim()}
            >
              {importing ? <SpinnerIcon size={14} className="gis-spin" /> : <UploadIcon size={14} />}
              <span>{importing ? "Đang nhập…" : "Nhập & hiển thị"}</span>
            </button>
          </div>
        </form>
      )}

      {ownLayers.isPending ? (
        <div role="status" aria-label="Đang tải danh sách lớp cá nhân" className="gis-skeleton-stack">
          <div className="gis-skeleton gis-skeleton-row" />
          <div className="gis-skeleton gis-skeleton-row" />
        </div>
      ) : ownLayers.isError ? (
        <PanelStatusBanner
          tone="danger"
          message="Không thể tải danh sách lớp cá nhân."
          actions={
            <button type="button" className="gis-text-button" onClick={() => void ownLayers.refetch()}>
              Thử lại
            </button>
          }
        />
      ) : layers.length === 0 ? (
        <div className="gis-empty">
          <CustomLayerIcon size={20} />
          <p>
            Tài khoản chưa có lớp dữ liệu riêng nào. Tải lên tệp GeoJSON hoặc CSV toạ độ để đối chiếu mặt bằng, tuyến
            đường hoặc vùng nghiên cứu trực tiếp trên bản đồ.
          </p>
          {!importOpen && (
            <button
              type="button"
              className="gis-neutral-button gis-inline-cta"
              onClick={() => setImportOpen(true)}
            >
              <UploadIcon size={14} />
              <span>Chọn tệp GeoJSON / CSV</span>
            </button>
          )}
        </div>
      ) : filteredLayers.length === 0 ? (
        <div className="gis-empty">
          <CustomLayerIcon size={20} />
          <p>Không tìm thấy lớp cá nhân khớp với &ldquo;{filterQuery.trim()}&rdquo;.</p>
        </div>
      ) : (
        <ul className="gis-layer-items" aria-label="Danh sách lớp cá nhân">
          {filteredLayers.map((layer) => {
            const setting = settings[layer.slug] ?? defaultLayerSetting(layer.slug);
            const isExpanded = expandedSlug === layer.slug;
            const isRenaming = renamingId === layer.id;
            const isConfirmingDelete = confirmDeleteId === layer.id;
            const isBusy = busyLayerId === layer.id;
            const createdDate = new Date(layer.createdAt);
            const createdText = !Number.isNaN(createdDate.getTime()) ? dateFmt.format(createdDate) : null;
            const layerColor = colorDrafts[layer.id] ?? layer.color ?? defaultCustomColor;
            const isExporting = exportingId === layer.id;

            return (
              <li
                key={layer.id}
                className="gis-layer"
                data-visible={setting.visible}
                data-expanded={isExpanded}
                style={{ padding: "0.32rem 0.48rem" }}
              >
                {isRenaming ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.32rem", padding: "0.18rem 0.1rem" }}>
                    <span className="gis-field" style={{ flex: 1, minHeight: "1.86rem" }}>
                      <input
                        type="text"
                        maxLength={80}
                        autoFocus
                        value={renameDraft}
                        onChange={(event) => setRenameDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            void handleSaveRename(layer.id);
                          } else if (event.key === "Escape") {
                            setRenamingId(null);
                          }
                        }}
                      />
                    </span>
                    <button
                      type="button"
                      className="gis-icon gis-neutral-button"
                      style={{ width: "1.72rem", height: "1.72rem" }}
                      title="Lưu tên mới"
                      aria-label="Lưu tên mới"
                      disabled={isBusy || !renameDraft.trim()}
                      onClick={() => void handleSaveRename(layer.id)}
                    >
                      <CheckIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="gis-icon"
                      style={{ width: "1.72rem", height: "1.72rem" }}
                      title="Hủy đổi tên"
                      aria-label="Hủy đổi tên"
                      onClick={() => setRenamingId(null)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="gis-layer-row" style={{ gap: "0.38rem" }}>
                    <span className="gis-layer-icon">
                      <CustomLayerIcon size={15} />
                      <i
                        className="gis-layer-swatch"
                        style={{ backgroundColor: layerColor }}
                        aria-hidden="true"
                      />
                    </span>

                    <button
                      type="button"
                      className="gis-layer-name"
                      aria-expanded={isExpanded}
                      title="Bấm để chỉnh màu, độ mờ, xuất hoặc xóa lớp"
                      onClick={() => setExpandedSlug(isExpanded ? null : layer.slug)}
                    >
                      <span className="gis-layer-title-line">
                        <span className="gis-layer-title">{layer.name}</span>
                      </span>
                      <span className="gis-layer-meta">
                        <span className="gis-layer-pill" data-tone={setting.visible ? "ready" : "muted"}>
                          {setting.visible ? "Đang hiển thị" : "Đang ẩn"}
                          {createdText ? ` · ${createdText}` : ""}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className="gis-icon"
                      style={{ width: "1.68rem", height: "1.68rem" }}
                      title={`Đổi tên lớp ${layer.name}`}
                      aria-label={`Đổi tên lớp ${layer.name}`}
                      onClick={() => {
                        setRenamingId(layer.id);
                        setRenameDraft(layer.name);
                      }}
                    >
                      <PencilIcon size={13} />
                    </button>

                    <button
                      type="button"
                      role="switch"
                      className="gis-switch"
                      title={setting.visible ? `Ẩn ${layer.name}` : `Hiện ${layer.name}`}
                      aria-label={`Hiển thị lớp ${layer.name}`}
                      aria-checked={setting.visible}
                      onClick={() => setLayerSetting(layer.slug, { visible: !setting.visible })}
                    >
                      <span aria-hidden="true" />
                    </button>
                  </div>
                )}

                {isExpanded && !isRenaming && (
                  <div className="gis-layer-controls">
                    <div style={{ display: "grid", gap: "0.3rem", paddingBottom: "0.3rem" }}>
                      <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "var(--gis-muted)" }}>Màu lớp</span>
                      <LayerColorPicker
                        label={`Màu của lớp ${layer.name}`}
                        value={layerColor}
                        onChange={(color) => handleColorChange(layer.id, layer.slug, color)}
                      />
                    </div>
                    <div className="gis-layer-controls-bar">
                      <label className="gis-opacity">
                        <span>
                          <SlidersIcon size={13} /> Độ mờ hiển thị
                          <b>{Math.round(setting.opacity * 100)}%</b>
                        </span>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          step="5"
                          aria-label={`Độ mờ lớp ${layer.name}`}
                          value={Math.max(10, Math.round(setting.opacity * 100))}
                          onChange={(event) =>
                            setLayerSetting(layer.slug, { opacity: Number(event.target.value) / 100 })
                          }
                        />
                      </label>

                      <button
                        type="button"
                        className="gis-icon"
                        style={{ width: "1.78rem", height: "1.78rem" }}
                        title={`Xuất lớp ${layer.name} ra tệp GeoJSON`}
                        aria-label={`Xuất lớp ${layer.name} ra tệp GeoJSON`}
                        disabled={isExporting}
                        onClick={() => void handleExport(layer.id, layer.name)}
                      >
                        {isExporting ? <SpinnerIcon size={14} className="gis-spin" /> : <DownloadIcon size={14} />}
                      </button>

                      {!isConfirmingDelete && (
                        <button
                          type="button"
                          className="gis-icon"
                          style={{ width: "1.78rem", height: "1.78rem", color: "var(--gis-danger)" }}
                          title={`Xóa lớp ${layer.name}`}
                          aria-label={`Xóa lớp ${layer.name}`}
                          onClick={() => setConfirmDeleteId(layer.id)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      )}
                    </div>

                    {isConfirmingDelete && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.4rem",
                          paddingTop: "0.35rem",
                          borderTop: "1px solid var(--gis-border-subtle)",
                          fontSize: "0.69rem",
                          fontWeight: 600,
                        }}
                      >
                        <span>Xóa vĩnh viễn lớp này?</span>
                        <div style={{ display: "inline-flex", gap: "0.3rem" }}>
                          <button
                            type="button"
                            className="gis-neutral-button"
                            style={{ padding: "0.18rem 0.56rem", fontSize: "0.67rem" }}
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            style={{
                              padding: "0.18rem 0.58rem",
                              borderRadius: "var(--gis-radius-pill)",
                              background: "var(--gis-danger)",
                              color: "#ffffff",
                              fontSize: "0.67rem",
                              fontWeight: 650,
                            }}
                            disabled={isBusy}
                            onClick={() => void handleConfirmDelete(layer.id, layer.slug)}
                          >
                            {isBusy ? "Đang xóa…" : "Xóa"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </PanelShell>
  );
}
