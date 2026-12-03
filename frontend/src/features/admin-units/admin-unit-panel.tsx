"use client";

import { useQuery } from "@tanstack/react-query";
import { Calendar, Crosshair, MapPinned, RotateCcw, Search, Store, Users, X } from "lucide-react";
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

function formatPeriod(validFrom: string | null, validTo: string | null): string {
  if (!validFrom) return "Chưa rõ thời kỳ";
  return validTo ? `${validFrom} → ${validTo}` : `Từ ${validFrom} (hiện hành)`;
}

export function AdminUnitPanel({
  userId,
  configured,
  selectedAdminUnit,
  referenceDate,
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
        { query: submittedQuery, asOfDate: referenceDate, level: adminLevelFilter, limit: 30 },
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
              placeholder="Ví dụ: Hà Nội, Cần Thơ, 79…"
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
              setReferenceDate(todayIsoDate());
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
          <div className="gis-quick-actions">
            {selectedAdminUnit.bounds && (
              <button
                type="button"
                className="gis-neutral-button"
                onClick={() => focusBounds(selectedAdminUnit.bounds!)}
              >
                <Crosshair size={14} aria-hidden="true" /> Xem ranh giới
              </button>
            )}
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
              onClick={() => setReferenceDate(search.data.coverage.hasOpenEnded ? todayIsoDate() : search.data.coverage.minDate!)}
            >
              Chuyển sang ngày có dữ liệu
            </button>
          )}
        </div>
      ) : search.data.items.length === 0 ? (
        <div className="gis-empty">
          <Search size={20} aria-hidden="true" />
          <p>Không tìm thấy đơn vị phù hợp với từ khóa &ldquo;{submittedQuery}&rdquo; tại ngày {referenceDate}.</p>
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
