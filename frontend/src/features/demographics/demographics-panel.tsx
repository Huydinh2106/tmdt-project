"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AdminBoundaryIcon, DemographicsIcon, EyeIcon, EyeOffIcon, LoginIcon } from "@/components/icons";
import { adminLevelLabel, type FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { listDemographicsForUnit } from "./repository";

const number = new Intl.NumberFormat("vi-VN");

function formatValue(value: number | null, unit: string): string {
  if (value === null) return "Chưa có số liệu";
  return `${number.format(value)} ${unit}`;
}

export function DemographicsPanel({
  userId,
  configured,
  selectedAdminUnit,
  onNavigateTab,
  embedded = false,
}: FeaturePanelProps & { embedded?: boolean }) {
  const filter = useFilterStore((state) => state.demographics);
  const setFilter = useFilterStore((state) => state.setDemographicsFilter);
  const layerVisible = useMapStore((state) => (state.layerSettings["dan-so"] ?? defaultLayerSetting("dan-so")).visible);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);

  const canQuery = Boolean(userId && configured && selectedAdminUnit?.id);
  const seriesQuery = useQuery({
    queryKey: ["demographics-series", userId, selectedAdminUnit?.id],
    queryFn: ({ signal }) => listDemographicsForUnit(selectedAdminUnit!.id, signal),
    enabled: canQuery,
  });

  const records = seriesQuery.data ?? [];
  const activeRecord =
    records.find(
      (record) =>
        (!filter.periodStart || record.periodStart === filter.periodStart) &&
        (!filter.source || record.source === filter.source),
    ) ?? records[0];

  const periods = Array.from(new Set(records.map((record) => record.periodStart)));
  const sources = Array.from(new Set(records.map((record) => record.source)));

  return (
    <div className="gis-module-content">
      {!embedded && (
        <div className="gis-chart-scope">
          <DemographicsIcon size={14} /> Dân số, số hộ và thu nhập theo phiên bản địa bàn
        </div>
      )}

      {!configured ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Đăng nhập để xem chuỗi số liệu nhân khẩu học theo địa bàn và kỳ.</p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : !selectedAdminUnit ? (
        <div className="gis-empty">
          <AdminBoundaryIcon size={20} />
          <p>Chọn một tỉnh hoặc xã từ bản đồ hoặc tab Địa bàn để xem dân số, số hộ và thu nhập theo kỳ.</p>
          <button
            type="button"
            className="gis-neutral-button gis-inline-cta"
            onClick={() => onNavigateTab("admin")}
          >
            Mở tra cứu địa bàn
          </button>
        </div>
      ) : (
        <>
          {!embedded ? (
            <section className="gis-selected-card">
              <div className="gis-selected-header">
                <div>
                  <span className="gis-badge">{adminLevelLabel(selectedAdminUnit.level)}</span>
                  <strong>{selectedAdminUnit.name}</strong>
                  <small>Mã {selectedAdminUnit.code}</small>
                </div>
                <button
                  type="button"
                  className="gis-neutral-button gis-compact-button"
                  aria-pressed={layerVisible}
                  onClick={() => setLayerSetting("dan-so", { visible: !layerVisible })}
                >
                  {layerVisible ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                  {layerVisible ? "Ẩn lớp" : "Hiện lớp"}
                </button>
              </div>
            </section>
          ) : (
            <div className="gis-scope-row">
              <span className="gis-small-note">Theo phiên bản địa bàn đang chọn</span>
              <button
                type="button"
                className="gis-neutral-button gis-compact-button"
                aria-pressed={layerVisible}
                onClick={() => setLayerSetting("dan-so", { visible: !layerVisible })}
              >
                {layerVisible ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                {layerVisible ? "Đang bật lớp" : "Hiện trên bản đồ"}
              </button>
            </div>
          )}

          {seriesQuery.isPending ? (
            <div role="status" aria-label="Đang tải dữ liệu dân số và thu nhập" className="gis-skeleton-stack">
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
            </div>
          ) : seriesQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể tải số liệu nhân khẩu học.</span>
              <button type="button" className="gis-text-button" onClick={() => void seriesQuery.refetch()}>
                Thử lại
              </button>
            </div>
          ) : records.length === 0 ? (
            <div className="gis-empty">
              <DemographicsIcon size={20} />
              <p>Chưa có bản ghi dân số và thu nhập cho phiên bản địa bàn này.</p>
            </div>
          ) : (
            <>
              <div className="gis-field-row">
                <label>
                  <span>Kỳ quan sát</span>
                  <span className="gis-field">
                    <select
                      value={filter.periodStart ?? activeRecord?.periodStart ?? ""}
                      onChange={(event) => setFilter({ periodStart: event.target.value || null })}
                    >
                      {periods.map((period) => (
                        <option key={period} value={period}>
                          {period}
                        </option>
                      ))}
                    </select>
                  </span>
                </label>

                <label>
                  <span>Nguồn số liệu</span>
                  <span className="gis-field">
                    <select
                      value={filter.source ?? ""}
                      onChange={(event) => setFilter({ source: event.target.value || null })}
                    >
                      <option value="">Tất cả nguồn ({sources.length})</option>
                      {sources.map((source) => (
                        <option key={source} value={source}>
                          {source}
                        </option>
                      ))}
                    </select>
                  </span>
                </label>
              </div>

              {activeRecord && (
                <dl className="gis-attributes">
                  <div>
                    <dt>Kỳ thống kê</dt>
                    <dd>
                      {activeRecord.periodStart} → {activeRecord.periodEnd}
                    </dd>
                  </div>
                  <div>
                    <dt>Dân số</dt>
                    <dd>{formatValue(activeRecord.population, "người")}</dd>
                  </div>
                  <div>
                    <dt>Số hộ</dt>
                    <dd>{formatValue(activeRecord.households, "hộ")}</dd>
                  </div>
                  <div>
                    <dt>Thu nhập bình quân</dt>
                    <dd>{formatValue(activeRecord.incomePerCapitaMonthlyVnd, "VND/người/tháng")}</dd>
                  </div>
                  <div>
                    <dt>Nguồn</dt>
                    <dd>{activeRecord.source}</dd>
                  </div>
                </dl>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
