"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Crosshair,
  Info,
  LogIn,
  MapPinned,
  RotateCcw,
  Search,
  Store,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  todayIsoDate,
  type AdminLevel,
  type FeaturePanelProps,
} from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { getAdminUnitDetail, searchAdminUnits } from "./repository";
import type { AdminSearchItem } from "./types";

const HISTORICAL_PRESET_DATE = "2024-06-01";
const number = new Intl.NumberFormat("vi-VN");

function formatPeriod(validFrom: string | null, validTo: string | null): string {
  if (!validFrom) return "Chưa rõ thời kỳ";
  return validTo ? `${validFrom} → ${validTo}` : `Từ ${validFrom} · Hiện hành`;
}

function isUnitValidOnDate(validFrom: string | null, validTo: string | null, date: string): boolean {
  if (!validFrom) return true;
  if (date < validFrom) return false;
  if (validTo && date >= validTo) return false;
  return true;
}

function sameBounds(a: LngLatBoundsTuple | null, b: LngLatBoundsTuple | null): boolean {
  if (!a || !b) return false;
  return a.every((value, index) => Math.abs(value - b[index]!) < 1e-6);
}

export function AdminUnitPanel({
  userId,
  configured,
  selectedAdminUnit,
  referenceDate,
  onSelectFeature,
  onSelectAdminUnit,
  onNavigateTab,
}: FeaturePanelProps) {
  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);
  const pickAbortRef = useRef<AbortController | null>(null);

  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const setAdminLevelFilter = useMapStore((state) => state.setAdminLevelFilter);
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusBounds = useMapStore((state) => state.focusBounds);

  const canQuery = Boolean(userId && configured);

  useEffect(() => {
    return () => {
      pickAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
    }, 240);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const search = useQuery({
    queryKey: ["admin-search", userId, debouncedQuery, referenceDate, adminLevelFilter],
    queryFn: ({ signal }) =>
      searchAdminUnits(
        { query: debouncedQuery, asOfDate: referenceDate, level: adminLevelFilter, limit: 35 },
        signal,
      ),
    enabled: canQuery,
  });

  async function pickUnit(item: AdminSearchItem) {
    pickAbortRef.current?.abort();
    const controller = new AbortController();
    pickAbortRef.current = controller;

    setSelectError(null);
    setSelectingId(item.id);
    setLayerSetting("dia-gioi", { visible: true });
    onSelectAdminUnit({ ...item, geometry: null });
    if (item.bounds) {
      focusBounds(item.bounds, { maxZoom: adminFocusMaxZoom(item.level) });
    }

    try {
      const detail = await getAdminUnitDetail(item.id, controller.signal);
      if (controller.signal.aborted) return;
      if (detail) {
        onSelectAdminUnit(detail);
        if (detail.bounds && !sameBounds(item.bounds, detail.bounds)) {
          focusBounds(detail.bounds, { maxZoom: adminFocusMaxZoom(detail.level) });
        }
      }
    } catch {
      if (!controller.signal.aborted) {
        setSelectError("Đã chọn địa bàn nhưng chưa tải được ranh giới chi tiết.");
      }
    } finally {
      if (pickAbortRef.current === controller) {
        pickAbortRef.current = null;
        setSelectingId(null);
      }
    }
  }

  function openSelectedDetail() {
    if (!selectedAdminUnit) return;
    const center: [number, number] = selectedAdminUnit.bounds
      ? [
          (selectedAdminUnit.bounds[0] + selectedAdminUnit.bounds[2]) / 2,
          (selectedAdminUnit.bounds[1] + selectedAdminUnit.bounds[3]) / 2,
        ]
      : [106.7, 10.78];

    setLayerSetting("dia-gioi", { visible: true });
    onSelectFeature({
      layerId: "dia-gioi",
      at: center,
      feature: {
        type: "Feature",
        id: selectedAdminUnit.id,
        geometry: selectedAdminUnit.geometry ?? { type: "Point", coordinates: center },
        properties: {
          id: selectedAdminUnit.id,
          name: selectedAdminUnit.name,
          code: selectedAdminUnit.code,
          level: selectedAdminUnit.level,
          parentId: selectedAdminUnit.parentId,
          parentName: selectedAdminUnit.parentName,
          region: selectedAdminUnit.regionName,
          validFrom: selectedAdminUnit.validFrom,
          validTo: selectedAdminUnit.validTo,
          source: selectedAdminUnit.source,
        },
      },
    });
  }

  const selectedValidOnDate = selectedAdminUnit
    ? isUnitValidOnDate(selectedAdminUnit.validFrom, selectedAdminUnit.validTo, referenceDate)
    : true;
  const today = todayIsoDate();
  const hasFilters = Boolean(queryInput.trim() || adminLevelFilter !== "auto" || referenceDate !== today);

  return (
    <div className="gis-module-content">
      <form
        className="gis-filter-form"
        onSubmit={(event) => {
          event.preventDefault();
          setDebouncedQuery(queryInput.trim());
        }}
      >
        <div className="gis-search-row">
          <label className="gis-search-grow">
            <span className="sr-only">Tìm tên tỉnh, phường/xã hoặc mã địa bàn</span>
            <span className="gis-field">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                name="admin-query"
                autoComplete="off"
                placeholder="Tìm tỉnh, phường/xã, mã (VD: Hà Nội, 79)…"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
              />
            </span>
          </label>
          {hasFilters && (
            <button
              type="button"
              className="gis-icon gis-neutral-button"
              title="Đặt lại bộ lọc"
              aria-label="Đặt lại bộ lọc"
              onClick={() => {
                setQueryInput("");
                setDebouncedQuery("");
                setReferenceDate(today);
                setAdminLevelFilter("auto");
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="gis-segmented" role="group" aria-label="Mốc thời kỳ nhanh">
          <button
            type="button"
            aria-pressed={referenceDate >= "2025-07-01"}
            onClick={() => setReferenceDate(today)}
          >
            Hiện hành (từ 07/2025)
          </button>
          <button
            type="button"
            aria-pressed={referenceDate < "2025-07-01"}
            onClick={() => setReferenceDate(HISTORICAL_PRESET_DATE)}
          >
            Trước sáp nhập (2024)
          </button>
        </div>

        <div className="gis-field-row">
          <label>
            <span>Ngày tham chiếu</span>
            <span className="gis-field">
              <Calendar size={13} aria-hidden="true" />
              <input
                type="date"
                name="reference-date"
                value={referenceDate}
                onChange={(event) => setReferenceDate(event.target.value)}
              />
            </span>
          </label>

          <label>
            <span>Cấp hiển thị</span>
            <span className="gis-field">
              <select
                name="admin-level"
                value={adminLevelFilter}
                onChange={(event) => setAdminLevelFilter(event.target.value as "auto" | AdminLevel)}
              >
                <option value="auto">Tự động</option>
                <option value="province">Tỉnh / TP</option>
                <option value="commune">Phường / Xã</option>
                <option value="district">Quận / Huyện (cũ)</option>
              </select>
            </span>
          </label>
        </div>
      </form>

      {selectedAdminUnit && (
        <section className="gis-selected-card" aria-label="Địa bàn đang chọn">
          <div className="gis-selected-header">
            <div>
              <span className="gis-badge">{adminLevelLabel(selectedAdminUnit.level)}</span>
              <strong>{selectedAdminUnit.name}</strong>
              <small>
                Mã {selectedAdminUnit.code} · {formatPeriod(selectedAdminUnit.validFrom, selectedAdminUnit.validTo)}
              </small>
            </div>
            <button
              type="button"
              className="gis-icon"
              title="Bỏ chọn địa bàn"
              aria-label="Bỏ chọn địa bàn"
              onClick={() => onSelectAdminUnit(null)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          {!selectedValidOnDate && (
            <div className="gis-layer-alert" role="status">
              <span>
                <AlertTriangle size={12} aria-hidden="true" style={{ display: "inline", marginRight: 4 }} />
                Không có hiệu lực vào ngày <strong>{referenceDate}</strong>.
              </span>
              {selectedAdminUnit.validFrom && (
                <button
                  type="button"
                  className="gis-text-button"
                  onClick={() => setReferenceDate(selectedAdminUnit.validFrom!)}
                >
                  Chuyển ngày
                </button>
              )}
            </div>
          )}

          <div className="gis-quick-actions">
            {selectedAdminUnit.bounds && (
              <button
                type="button"
                className="gis-neutral-button"
                onClick={() =>
                  focusBounds(selectedAdminUnit.bounds!, { maxZoom: adminFocusMaxZoom(selectedAdminUnit.level) })
                }
              >
                <Crosshair size={13} aria-hidden="true" /> Phóng tới
              </button>
            )}
            <button type="button" className="gis-neutral-button" onClick={openSelectedDetail}>
              <Info size={13} aria-hidden="true" /> Lịch sử
            </button>
            <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("demographics")}>
              <Users size={13} aria-hidden="true" /> Dân số
            </button>
            <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("poi")}>
              <Store size={13} aria-hidden="true" /> POI
            </button>
          </div>
        </section>
      )}

      {selectError && (
        <p role="alert" className="gis-small-note">
          {selectError}
        </p>
      )}

      {!configured ? (
        <div className="gis-empty">
          <MapPinned size={18} aria-hidden="true" />
          <p>Dịch vụ dữ liệu hiện chưa kết nối. Bản đồ nền vẫn hoạt động bình thường.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <MapPinned size={18} aria-hidden="true" />
          <p>Đăng nhập để tra cứu tỉnh, phường/xã theo mốc thời gian và xem lịch sử địa giới.</p>
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            <LogIn size={14} aria-hidden="true" /> Đăng nhập
          </Link>
        </div>
      ) : search.isPending ? (
        <div role="status" aria-label="Đang tra cứu địa giới" className="gis-skeleton-stack">
          <div className="gis-skeleton gis-skeleton-row" />
          <div className="gis-skeleton gis-skeleton-row" />
          <div className="gis-skeleton gis-skeleton-row" />
          <div className="gis-skeleton gis-skeleton-row" />
        </div>
      ) : search.isError ? (
        <div role="alert" className="gis-layer-alert">
          <span>Không thể tra cứu địa giới lúc này.</span>
          <button type="button" className="gis-text-button" onClick={() => void search.refetch()}>
            Thử lại
          </button>
        </div>
      ) : !search.data.coverage.hasAnyUnits ? (
        <div className="gis-empty">
          <MapPinned size={18} aria-hidden="true" />
          <p>Chưa có dữ liệu địa giới hành chính trong hệ thống.</p>
        </div>
      ) : !search.data.coverage.hasUnitsOnDate ? (
        <div className="gis-empty">
          <Calendar size={18} aria-hidden="true" />
          <p>
            Ngày <strong>{referenceDate}</strong> nằm ngoài phạm vi dữ liệu
            {search.data.coverage.minDate
              ? ` (${search.data.coverage.minDate}${
                  search.data.coverage.hasOpenEnded
                    ? " – hiện tại"
                    : search.data.coverage.maxDate
                      ? ` – ${search.data.coverage.maxDate}`
                      : ""
                })`
              : ""}
            .
          </p>
          {search.data.coverage.minDate && (
            <button
              type="button"
              className="gis-neutral-button gis-inline-cta"
              onClick={() =>
                setReferenceDate(search.data.coverage.hasOpenEnded ? today : search.data.coverage.minDate!)
              }
            >
              Chuyển sang ngày có dữ liệu
            </button>
          )}
        </div>
      ) : search.data.items.length === 0 ? (
        <div className="gis-empty">
          <Search size={18} aria-hidden="true" />
          <p>Không tìm thấy đơn vị phù hợp với &ldquo;{debouncedQuery}&rdquo; tại ngày {referenceDate}.</p>
          <button
            type="button"
            className="gis-neutral-button gis-inline-cta"
            onClick={() =>
              setReferenceDate(referenceDate >= "2025-07-01" ? HISTORICAL_PRESET_DATE : today)
            }
          >
            Tìm ở kỳ {referenceDate >= "2025-07-01" ? "trước sáp nhập (2024)" : "hiện hành"}
          </button>
        </div>
      ) : (
        <>
          <div className="gis-list-header">
            <span>{number.format(search.data.items.length)} đơn vị</span>
            {search.isFetching && <span className="gis-list-updating">Đang cập nhật…</span>}
          </div>
          <ul className="gis-result-list" aria-label="Kết quả tra cứu địa giới">
            {search.data.items.map((item) => {
              const active = selectedAdminUnit?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="gis-result-item"
                    data-active={active}
                    disabled={selectingId === item.id}
                    onClick={() => void pickUnit(item)}
                  >
                    <div className="gis-result-top">
                      <strong>{item.name}</strong>
                      <span className="gis-badge">{adminLevelLabel(item.level)}</span>
                    </div>
                    <small>
                      Mã {item.code}
                      {item.parentName ? ` · ${item.parentName}` : ""}
                      {item.regionName ? ` · ${item.regionName}` : ""}
                    </small>
                    <small>{formatPeriod(item.validFrom, item.validTo)}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
