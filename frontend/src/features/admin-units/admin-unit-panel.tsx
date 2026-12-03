"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Calendar, Crosshair, Info, MapPinned, RotateCcw, Search, Store, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  adminLevelLabel,
  todayIsoDate,
  type AdminLevel,
  type FeaturePanelProps,
} from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { getAdminUnitDetail, searchAdminUnits } from "./repository";
import type { AdminSearchItem } from "./types";

const HISTORICAL_PRESET_DATE = "2024-06-01";

function formatPeriod(validFrom: string | null, validTo: string | null): string {
  if (!validFrom) return "Chưa rõ thời kỳ";
  return validTo ? `${validFrom} → ${validTo}` : `Từ ${validFrom} (hiện hành)`;
}

function isUnitValidOnDate(validFrom: string | null, validTo: string | null, date: string): boolean {
  if (!validFrom) return true;
  if (date < validFrom) return false;
  if (validTo && date >= validTo) return false;
  return true;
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
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);

  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const setAdminLevelFilter = useMapStore((state) => state.setAdminLevelFilter);
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusBounds = useMapStore((state) => state.focusBounds);

  const canQuery = Boolean(userId && configured);

  const search = useQuery({
    queryKey: ["admin-search", userId, submittedQuery, referenceDate, adminLevelFilter],
    queryFn: ({ signal }) =>
      searchAdminUnits(
        { query: submittedQuery, asOfDate: referenceDate, level: adminLevelFilter, limit: 35 },
        signal,
      ),
    enabled: canQuery,
  });

  async function pickUnit(item: AdminSearchItem) {
    setSelectError(null);
    setSelectingId(item.id);
    setLayerSetting("dia-gioi", { visible: true });
    onSelectAdminUnit({ ...item, geometry: null });
    if (item.bounds) {
      focusBounds(item.bounds, { maxZoom: item.level === "commune" ? 13 : 10 });
    }

    try {
      const controller = new AbortController();
      const detail = await getAdminUnitDetail(item.id, controller.signal);
      if (detail) {
        onSelectAdminUnit(detail);
        if (detail.bounds) {
          focusBounds(detail.bounds, { maxZoom: detail.level === "commune" ? 13 : 10 });
        }
      }
    } catch {
      setSelectError("Đã chọn địa bàn nhưng chưa tải được hình học ranh giới chi tiết.");
    } finally {
      setSelectingId(null);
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

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <MapPinned size={14} aria-hidden="true" /> Tra cứu địa giới hành chính theo thời kỳ
      </div>

      <form
        className="gis-filter-form"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmittedQuery(queryInput.trim());
        }}
      >
        <label>
          <span>Tên tỉnh, xã hoặc mã địa bàn</span>
          <span className="gis-field">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              name="admin-query"
              autoComplete="off"
              placeholder="Ví dụ: Hà Nội, Bình Dương, 79…"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
            />
          </span>
        </label>

        <div className="gis-field-row">
          <label>
            <span>Ngày tham chiếu</span>
            <span className="gis-field">
              <Calendar size={14} aria-hidden="true" />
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
                <option value="auto">Tự động theo zoom</option>
                <option value="province">Tỉnh / TP</option>
                <option value="commune">Phường / Xã</option>
                <option value="district">Quận / Huyện (lịch sử)</option>
              </select>
            </span>
          </label>
        </div>

        <div className="gis-quick-actions" aria-label="Mốc thời kỳ nhanh">
          <button
            type="button"
            className="gis-neutral-button"
            aria-pressed={referenceDate >= "2025-07-01"}
            onClick={() => setReferenceDate(today)}
          >
            Hiện hành (từ 07/2025)
          </button>
          <button
            type="button"
            className="gis-neutral-button"
            aria-pressed={referenceDate < "2025-07-01"}
            onClick={() => setReferenceDate(HISTORICAL_PRESET_DATE)}
          >
            Trước sáp nhập (2024)
          </button>
        </div>

        <div className="gis-filter-actions">
          <button type="submit" className="gis-primary-button" disabled={!canQuery}>
            <Search size={15} aria-hidden="true" /> Tra cứu địa giới
          </button>
          <button
            type="button"
            className="gis-icon gis-neutral-button"
            title="Về hôm nay và xóa từ khóa"
            aria-label="Về hôm nay và xóa từ khóa"
            onClick={() => {
              setQueryInput("");
              setSubmittedQuery("");
              setReferenceDate(today);
              setAdminLevelFilter("auto");
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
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
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          {!selectedValidOnDate && (
            <div className="gis-layer-alert" role="status">
              <span>
                <AlertTriangle size={13} aria-hidden="true" style={{ display: "inline", marginRight: 4 }} />
                Phiên bản này không còn hiệu lực vào ngày <strong>{referenceDate}</strong>.
              </span>
              {selectedAdminUnit.validFrom && (
                <button
                  type="button"
                  className="gis-text-button"
                  onClick={() => setReferenceDate(selectedAdminUnit.validFrom!)}
                >
                  Đổi ngày
                </button>
              )}
            </div>
          )}

          <div className="gis-quick-actions">
            {selectedAdminUnit.bounds && (
              <button
                type="button"
                className="gis-neutral-button"
                onClick={() => focusBounds(selectedAdminUnit.bounds!)}
              >
                <Crosshair size={14} aria-hidden="true" /> Ranh giới
              </button>
            )}
            <button type="button" className="gis-neutral-button" onClick={openSelectedDetail}>
              <Info size={14} aria-hidden="true" /> Chi tiết &amp; lịch sử
            </button>
            <button
              type="button"
              className="gis-neutral-button"
              onClick={() => onNavigateTab("demographics")}
            >
              <Users size={14} aria-hidden="true" /> Dân số
            </button>
            <button
              type="button"
              className="gis-neutral-button"
              onClick={() => onNavigateTab("poi")}
            >
              <Store size={14} aria-hidden="true" /> Lọc POI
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
          <MapPinned size={20} aria-hidden="true" />
          <p>Supabase chưa được cấu hình. Bản đồ nền WeMap vẫn hoạt động độc lập.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <MapPinned size={20} aria-hidden="true" />
          <p>Đăng nhập để tra cứu tỉnh, xã theo thời kỳ và làm nổi bật ranh giới từ Supabase.</p>
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            Đăng nhập
          </Link>
        </div>
      ) : search.isPending ? (
        <p role="status" className="gis-small-note">
          Đang tra cứu địa giới cho ngày {referenceDate}…
        </p>
      ) : search.isError ? (
        <p role="alert" className="gis-small-note">
          Không thể tra cứu địa giới.{" "}
          <button type="button" className="gis-text-button" onClick={() => void search.refetch()}>
            Thử lại
          </button>
        </p>
      ) : !search.data.coverage.hasAnyUnits ? (
        <div className="gis-empty">
          <MapPinned size={20} aria-hidden="true" />
          <p>Cơ sở dữ liệu chưa có bản ghi địa giới (`admin_units`). Nạp bộ dữ liệu tỉnh/xã để bắt đầu tra cứu.</p>
        </div>
      ) : !search.data.coverage.hasUnitsOnDate ? (
        <div className="gis-empty">
          <Calendar size={20} aria-hidden="true" />
          <p>
            Ngày tham chiếu <strong>{referenceDate}</strong> nằm ngoài phạm vi dữ liệu
            {search.data.coverage.minDate
              ? ` (dữ liệu từ ${search.data.coverage.minDate}${
                  search.data.coverage.hasOpenEnded
                    ? " đến hiện tại"
                    : search.data.coverage.maxDate
                      ? ` đến ${search.data.coverage.maxDate}`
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
          <Search size={20} aria-hidden="true" />
          <p>
            Không tìm thấy đơn vị phù hợp với từ khóa &ldquo;{submittedQuery}&rdquo; tại ngày {referenceDate}.
          </p>
          <button
            type="button"
            className="gis-neutral-button gis-inline-cta"
            onClick={() =>
              setReferenceDate(referenceDate >= "2025-07-01" ? HISTORICAL_PRESET_DATE : today)
            }
          >
            Thử tìm ở kỳ {referenceDate >= "2025-07-01" ? "trước sáp nhập (2024)" : "hiện hành (sau 07/2025)"}
          </button>
        </div>
      ) : (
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
                    {item.parentName ? ` · Thuộc ${item.parentName}` : ""}
                    {item.regionName ? ` · ${item.regionName}` : ""}
                  </small>
                  <small>{formatPeriod(item.validFrom, item.validTo)}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
