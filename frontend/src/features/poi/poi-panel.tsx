"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Feature } from "geojson";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ChartBarIcon,
  EyeIcon,
  EyeOffIcon,
  ListIcon,
  LoginIcon,
  PoiMarkerIcon,
  RefreshIcon,
  ResetIcon,
  SearchIcon,
} from "@/components/icons";
import type { MapViewport } from "@/features/map/types/map-provider";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import styles from "./poi.module.css";
import { getPoiStats, listPoiCategories, POI_PAGE_SIZE, searchPois } from "./repository";
import type { PoiItem, PoiScopeArgs, PoiStats } from "./types";

type PoiView = "list" | "stats";
type Bounds = NonNullable<PoiScopeArgs["bounds"]>;

const number = new Intl.NumberFormat("vi-VN");
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
/** The shared map draws at most this many points per layer request (DEFAULT_LAYER_LIMIT in use-workspace-data). */
const POI_MAP_LIMIT = 250;

function roundBounds(viewport: MapViewport): Bounds {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    west: round(viewport.west),
    south: round(viewport.south),
    east: round(viewport.east),
    north: round(viewport.north),
  };
}

function sameBounds(a: Bounds | null, b: Bounds | null) {
  if (!a || !b) return a === b;
  return a.west === b.west && a.south === b.south && a.east === b.east && a.north === b.north;
}

function poiFeature(item: PoiItem): Feature {
  return {
    type: "Feature",
    id: item.id,
    geometry: { type: "Point", coordinates: item.coordinates },
    properties: {
      name: item.name,
      category: item.category,
      adminUnitId: item.adminUnitId,
      adminUnitName: item.adminUnitName,
    },
  };
}

export function PoiPanel({ userId, configured, selectedAdminUnit, viewport, onSelectFeature }: FeaturePanelProps) {
  const poiFilter = useFilterStore((state) => state.poi);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);
  const resetPoiFilter = useFilterStore((state) => state.resetPoiFilter);
  const poiLayerVisible = useMapStore((state) => (state.layerSettings.poi ?? defaultLayerSetting("poi")).visible);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusPoint = useMapStore((state) => state.focusPoint);

  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const [view, setView] = useState<PoiView>("list");
  const [activeId, setActiveId] = useState<string | null>(null);
  const queryValue = queryDraft ?? poiFilter.query;
  const canQuery = Boolean(userId && configured);

  useEffect(() => {
    if (queryDraft === null) return;
    const trimmed = queryDraft.trim();
    const timer = window.setTimeout(() => {
      setPoiFilter({ query: trimmed });
      if (trimmed) setLayerSetting("poi", { visible: true });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [queryDraft, setLayerSetting, setPoiFilter]);

  const usingAdminScope =
    poiFilter.scope === "admin" || (poiFilter.scope === "auto" && Boolean(selectedAdminUnit));
  const adminUnitId = usingAdminScope && selectedAdminUnit ? selectedAdminUnit.id : null;

  // The list keeps the map area it was searched in, so panning or focusing a result does not reshuffle it.
  // Changing the filters or pressing "Tìm trong khung nhìn này" takes the current map area again.
  const currentBounds = useMemo(() => (viewport ? roundBounds(viewport) : null), [viewport]);
  const [searchBounds, setSearchBounds] = useState<Bounds | null>(null);
  const filterKey = `${poiFilter.query}|${poiFilter.category}|${adminUnitId ?? ""}`;
  const [boundsFilterKey, setBoundsFilterKey] = useState(filterKey);
  if (boundsFilterKey !== filterKey || (searchBounds === null && currentBounds !== null)) {
    setBoundsFilterKey(filterKey);
    setSearchBounds(currentBounds);
  }
  const boundsOutdated = !adminUnitId && currentBounds !== null && !sameBounds(searchBounds, currentBounds);

  const scope = useMemo<PoiScopeArgs>(
    () => ({
      query: poiFilter.query,
      category: poiFilter.category,
      adminUnitId,
      bounds: adminUnitId ? null : searchBounds,
    }),
    [adminUnitId, poiFilter.category, poiFilter.query, searchBounds],
  );
  // Statistics summarise what the map is showing, so they follow the current map area like the POI layer does.
  const statsScope = useMemo<PoiScopeArgs>(
    () => ({
      query: poiFilter.query,
      category: poiFilter.category,
      adminUnitId,
      bounds: adminUnitId ? null : currentBounds,
    }),
    [adminUnitId, currentBounds, poiFilter.category, poiFilter.query],
  );

  const categoriesQuery = useQuery({
    queryKey: ["poi-categories", userId],
    queryFn: ({ signal }) => listPoiCategories(signal),
    enabled: canQuery,
    staleTime: 10 * 60 * 1000,
  });

  const listQuery = useInfiniteQuery({
    queryKey: ["poi-search", userId, scope],
    queryFn: ({ pageParam, signal }) => searchPois(scope, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => {
      const next = last.offset + last.items.length;
      return last.items.length === POI_PAGE_SIZE && next < last.total && next <= 10000 ? next : undefined;
    },
    enabled: canQuery && view === "list",
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });

  const statsQuery = useQuery({
    queryKey: ["poi-stats", userId, statsScope],
    queryFn: ({ signal }) => getPoiStats(statsScope, signal),
    enabled: canQuery && view === "stats",
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });

  const scopeLabel =
    usingAdminScope && selectedAdminUnit
      ? `Phạm vi: Địa bàn ${selectedAdminUnit.name}`
      : viewport
        ? `Phạm vi: Khung nhìn bản đồ (zoom ${viewport.zoom.toFixed(1)})`
        : "Phạm vi: Khung nhìn bản đồ";
  const scopeShort =
    usingAdminScope && selectedAdminUnit
      ? selectedAdminUnit.name
      : view === "list"
        ? "khung nhìn đã tìm"
        : "khung nhìn bản đồ";
  const hasFilters = Boolean(queryValue.trim() || poiFilter.category || poiFilter.scope !== "auto");
  const items = listQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const total = listQuery.data?.pages[0]?.total ?? 0;
  const scopeTotal = view === "list" ? listQuery.data?.pages[0]?.total : statsQuery.data?.total;
  const mapLimited = poiLayerVisible && scopeTotal !== undefined && scopeTotal > POI_MAP_LIMIT;

  function clearQuery() {
    setQueryDraft(null);
    setPoiFilter({ query: "" });
  }

  // Offered when nothing matches: widen the area by switching between the selected unit and the map view.
  const scopeAction: { label: string; run: () => void } | null = adminUnitId
    ? { label: "Tìm theo khung nhìn bản đồ", run: () => setPoiFilter({ scope: "viewport" }) }
    : selectedAdminUnit
      ? { label: `Tìm trong ${selectedAdminUnit.name}`, run: () => setPoiFilter({ scope: "admin" }) }
      : null;

  function pickCategory(category: string) {
    setPoiFilter({ category });
    if (category) setLayerSetting("poi", { visible: true });
  }

  function selectItem(item: PoiItem) {
    setActiveId(item.id);
    setLayerSetting("poi", { visible: true });
    focusPoint(item.coordinates, 17);
    onSelectFeature({ layerId: "poi", feature: poiFeature(item), at: item.coordinates });
  }

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <PoiMarkerIcon size={14} /> {scopeLabel}
      </div>

      {!configured ? (
        <div className="gis-empty">
          <PoiMarkerIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <PoiMarkerIcon size={20} />
          <p>Đăng nhập để tìm kiếm, lọc nhóm và xem thống kê điểm quan tâm (POI).</p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <form
            className="gis-filter-form"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = queryValue.trim();
              setQueryDraft(null);
              setPoiFilter({ query: trimmed });
              setLayerSetting("poi", { visible: true });
            }}
          >
            <div className="gis-search-row">
              <label className="gis-search-grow">
                <span className="sr-only">Tìm địa điểm theo tên</span>
                <span className="gis-field">
                  <SearchIcon size={14} />
                  <input
                    type="search"
                    name="poi-query"
                    autoComplete="off"
                    placeholder="Tìm quán phở, cà phê, nhà hàng…"
                    value={queryValue}
                    onChange={(event) => setQueryDraft(event.target.value)}
                    onBlur={() => {
                      if (queryDraft !== null) {
                        const trimmed = queryDraft.trim();
                        setPoiFilter({ query: trimmed });
                        setQueryDraft(null);
                      }
                    }}
                  />
                </span>
              </label>
              {hasFilters && (
                <button
                  type="button"
                  className="gis-icon gis-neutral-button"
                  title="Xóa bộ lọc POI"
                  aria-label="Xóa bộ lọc POI"
                  onClick={() => {
                    setQueryDraft(null);
                    resetPoiFilter();
                  }}
                >
                  <ResetIcon size={14} />
                </button>
              )}
            </div>

            <label>
              <span>Nhóm địa điểm</span>
              <span className="gis-field">
                <select
                  name="poi-category"
                  value={poiFilter.category}
                  onChange={(event) => pickCategory(event.target.value)}
                >
                  <option value="">Tất cả nhóm</option>
                  {(categoriesQuery.data ?? []).map(({ category, count }) => (
                    <option key={category} value={category}>
                      {category} ({number.format(count)})
                    </option>
                  ))}
                  {poiFilter.category &&
                    !(categoriesQuery.data ?? []).some(({ category }) => category === poiFilter.category) && (
                      <option value={poiFilter.category}>{poiFilter.category}</option>
                    )}
                </select>
              </span>
            </label>

            <label>
              <span>Chế độ phạm vi</span>
              <span className="gis-field">
                <select
                  name="poi-scope"
                  value={poiFilter.scope}
                  onChange={(event) =>
                    setPoiFilter({ scope: event.target.value as "auto" | "admin" | "viewport" })
                  }
                >
                  <option value="auto">Tự động (ưu tiên địa bàn đang chọn)</option>
                  <option value="admin" disabled={!selectedAdminUnit}>
                    Trong địa bàn đang chọn
                  </option>
                  <option value="viewport">Theo khung nhìn bản đồ</option>
                </select>
              </span>
            </label>

            <button
              type="button"
              className={poiLayerVisible ? "gis-neutral-button gis-compact-button" : "gis-primary-button"}
              aria-pressed={poiLayerVisible}
              onClick={() => setLayerSetting("poi", { visible: !poiLayerVisible })}
            >
              {poiLayerVisible ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
              {poiLayerVisible ? "Đang hiện lớp POI (Bấm để ẩn)" : "Hiện lớp POI trên bản đồ"}
            </button>
          </form>

          <div className="gis-segmented" role="group" aria-label="Chế độ xem điểm quan tâm">
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
              <ListIcon size={14} /> Danh sách
            </button>
            <button type="button" aria-pressed={view === "stats"} onClick={() => setView("stats")}>
              <ChartBarIcon size={14} /> Thống kê
            </button>
          </div>

          {mapLimited && (
            <p className="gis-small-note" role="note">
              Bản đồ chỉ vẽ tối đa {number.format(POI_MAP_LIMIT)} điểm mỗi lần; danh sách và thống kê vẫn tính đủ{" "}
              {number.format(scopeTotal ?? 0)} điểm. Phóng to hoặc lọc thêm để xem đủ trên bản đồ.
            </p>
          )}

          {view === "list" && boundsOutdated && (
            <div className={styles.refreshArea}>
              <button
                type="button"
                className="gis-neutral-button gis-compact-button"
                onClick={() => setSearchBounds(currentBounds)}
              >
                <RefreshIcon size={14} /> Tìm trong khung nhìn này
              </button>
            </div>
          )}

          {view === "list" ? (
            listQuery.isPending ? (
              <div role="status" aria-label="Đang tìm địa điểm" className="gis-skeleton-stack">
                <div className="gis-skeleton gis-skeleton-row" />
                <div className="gis-skeleton gis-skeleton-row" />
                <div className="gis-skeleton gis-skeleton-row" />
                <div className="gis-skeleton gis-skeleton-row" />
              </div>
            ) : listQuery.isError && items.length === 0 ? (
              <div role="alert" className="gis-layer-alert">
                <span>Không thể tải danh sách địa điểm lúc này.</span>
                <button type="button" className="gis-text-button" onClick={() => void listQuery.refetch()}>
                  Thử lại
                </button>
              </div>
            ) : items.length === 0 ? (
              <EmptyResult
                query={poiFilter.query}
                category={poiFilter.category}
                scopeName={scopeShort}
                onClearQuery={clearQuery}
                onClearCategory={() => pickCategory("")}
                scopeAction={scopeAction}
              />
            ) : (
              <>
                <div className="gis-list-header">
                  <span>
                    {number.format(total)} địa điểm · đang hiện {number.format(items.length)}
                  </span>
                  {listQuery.isFetching && !listQuery.isFetchingNextPage && (
                    <span className="gis-list-updating">Đang cập nhật…</span>
                  )}
                </div>
                <ul className="gis-result-list" aria-label="Kết quả tìm địa điểm">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="gis-result-item"
                        data-active={activeId === item.id}
                        onClick={() => selectItem(item)}
                      >
                        <div className="gis-result-top">
                          <strong>{item.name}</strong>
                          <span className="gis-badge">{item.category}</span>
                        </div>
                        {item.address && <small>{item.address}</small>}
                        <small>{item.adminUnitName ?? "Chưa gắn địa bàn"}</small>
                      </button>
                    </li>
                  ))}
                </ul>
                {listQuery.isFetchNextPageError && (
                  <div role="alert" className="gis-layer-alert">
                    <span>Không tải thêm được địa điểm.</span>
                    <button type="button" className="gis-text-button" onClick={() => void listQuery.fetchNextPage()}>
                      Thử lại
                    </button>
                  </div>
                )}
                {listQuery.hasNextPage && (
                  <button
                    type="button"
                    className={`gis-load-more-btn ${styles.loadMore}`}
                    disabled={listQuery.isFetchingNextPage}
                    onClick={() => void listQuery.fetchNextPage()}
                  >
                    {listQuery.isFetchingNextPage
                      ? "Đang tải…"
                      : `Xem thêm ${number.format(Math.min(POI_PAGE_SIZE, total - items.length))} địa điểm`}
                  </button>
                )}
              </>
            )
          ) : statsQuery.isPending ? (
            <div role="status" aria-label="Đang tải thống kê địa điểm" className="gis-skeleton-stack">
              <div className="gis-kpis">
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
              </div>
              <div className="gis-skeleton gis-skeleton-chart" />
            </div>
          ) : statsQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể tải thống kê địa điểm lúc này.</span>
              <button type="button" className="gis-text-button" onClick={() => void statsQuery.refetch()}>
                Thử lại
              </button>
            </div>
          ) : statsQuery.data.total === 0 ? (
            <EmptyResult
              query={poiFilter.query}
              category={poiFilter.category}
              scopeName={scopeShort}
              onClearQuery={clearQuery}
              onClearCategory={() => pickCategory("")}
              scopeAction={scopeAction}
            />
          ) : (
            <PoiStatsView
              stats={statsQuery.data}
              updating={statsQuery.isFetching}
              activeCategory={poiFilter.category}
              onPickCategory={(category) => pickCategory(category === poiFilter.category ? "" : category)}
            />
          )}
        </>
      )}
    </div>
  );
}

function EmptyResult({
  query,
  category,
  scopeName,
  onClearQuery,
  onClearCategory,
  scopeAction,
}: {
  query: string;
  category: string;
  scopeName: string;
  onClearQuery: () => void;
  onClearCategory: () => void;
  scopeAction: { label: string; run: () => void } | null;
}) {
  return (
    <div className="gis-empty">
      <SearchIcon size={20} />
      <p>
        Không có địa điểm
        {query ? <> khớp &ldquo;{query}&rdquo;</> : null}
        {category ? <> thuộc nhóm {category}</> : null} trong {scopeName}.
      </p>
      <div className={styles.emptyActions}>
        {query && (
          <button type="button" className="gis-neutral-button gis-compact-button" onClick={onClearQuery}>
            Bỏ từ khóa
          </button>
        )}
        {category && (
          <button type="button" className="gis-neutral-button gis-compact-button" onClick={onClearCategory}>
            Tất cả nhóm
          </button>
        )}
        {scopeAction && (
          <button type="button" className="gis-neutral-button gis-compact-button" onClick={scopeAction.run}>
            {scopeAction.label}
          </button>
        )}
      </div>
      {!scopeAction && <p className="gis-small-note">Di chuyển bản đồ tới khu vực khác hoặc chọn một địa bàn.</p>}
    </div>
  );
}

function PoiStatsView({
  stats,
  updating,
  activeCategory,
  onPickCategory,
}: {
  stats: PoiStats;
  updating: boolean;
  activeCategory: string;
  onPickCategory: (category: string) => void;
}) {
  const maxCategory = Math.max(1, ...stats.byCategory.map(({ count }) => count));
  const maxWard = Math.max(1, ...stats.byWard.map(({ count }) => count));

  return (
    <div className={styles.stack}>
      <dl className="gis-kpis" aria-label="Chỉ tiêu địa điểm trong phạm vi">
        <div className="gis-kpi">
          <dt>
            <PoiMarkerIcon size={14} />
            <span>Số địa điểm</span>
          </dt>
          <dd>{number.format(stats.total)}</dd>
        </div>
        <div className="gis-kpi">
          <dt>
            <ChartBarIcon size={14} />
            <span>Mật độ / km²</span>
          </dt>
          <dd>{stats.densityPerKm2 !== null ? decimal.format(stats.densityPerKm2) : "—"}</dd>
        </div>
      </dl>

      <section className="gis-chart-card" aria-labelledby="poi-stats-category">
        <div className="gis-chart-header">
          <h3 id="poi-stats-category">Cơ cấu theo nhóm</h3>
          <span className="gis-chart-meta">{updating ? "Đang cập nhật…" : `${stats.byCategory.length} nhóm`}</span>
        </div>
        <ul className={styles.barList}>
          {stats.byCategory.map(({ category, count }) => (
            <li key={category}>
              <button
                type="button"
                className={styles.barButton}
                aria-pressed={activeCategory === category}
                title={activeCategory === category ? "Bỏ lọc nhóm này" : "Lọc theo nhóm này"}
                onClick={() => onPickCategory(category)}
              >
                <span className={styles.barLabel}>
                  <span>{category}</span>
                  <b>
                    {number.format(count)}{" "}
                    <small>({decimal.format((count / Math.max(stats.total, 1)) * 100)}%)</small>
                  </b>
                </span>
                <span className={styles.barTrack} aria-hidden="true">
                  <span className={styles.barFill} style={{ width: `${(count / maxCategory) * 100}%` }} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {stats.byWard.length > 0 && (
        <section className="gis-chart-card" aria-labelledby="poi-stats-ward">
          <div className="gis-chart-header">
            <h3 id="poi-stats-ward">Phường/xã nhiều địa điểm nhất</h3>
            <span className="gis-chart-meta">Top {stats.byWard.length}</span>
          </div>
          <ol className={styles.barList}>
            {stats.byWard.map((ward, index) => (
              <li key={ward.adminUnitId} className={styles.rankRow}>
                <span className={styles.rankIndex}>{index + 1}</span>
                <div className={styles.barButton}>
                  <span className={styles.barLabel}>
                    <span>{ward.name}</span>
                    <b>
                      {number.format(ward.count)}
                      {ward.densityPerKm2 !== null && <small> · {decimal.format(ward.densityPerKm2)}/km²</small>}
                    </b>
                  </span>
                  <span className={styles.barTrack} aria-hidden="true">
                    <span className={styles.barFill} style={{ width: `${(ward.count / maxWard) * 100}%` }} />
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
