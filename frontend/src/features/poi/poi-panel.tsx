"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Feature } from "geojson";
import { useEffect, useMemo, useState } from "react";
import {
  ChartBarIcon,
  EyeIcon,
  ListIcon,
  PoiMarkerIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/icons";
import {
  ContextualAiCta,
  GuestPromptCard,
  PanelScopeBar,
  PanelSearchInput,
  PanelShell,
  PanelStatusBanner,
  SegmentedControl,
  type SegmentedOption,
} from "@/components/workspace-panel/panel-primitives";
import type { MapViewport } from "@/features/map/types/map-provider";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import styles from "./poi.module.css";
import { getPoiStats, listPoiCatalog, POI_PAGE_SIZE, searchPois } from "./repository";
import { POI_MAP_LIMIT, poiCategoryColor, poiSectorLabel, type PoiItem, type PoiScopeArgs, type PoiStats } from "./types";

type PoiView = "list" | "stats";
type Bounds = NonNullable<PoiScopeArgs["bounds"]>;

const TOP_CHIP_CATEGORIES = 6;
const number = new Intl.NumberFormat("vi-VN");
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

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

export function PoiPanel({
  userId,
  configured,
  selectedAdminUnit,
  viewport,
  onSelectFeature,
  onNavigateTab,
}: FeaturePanelProps) {
  const poiFilter = useFilterStore((state) => state.poi);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);
  const resetPoiFilter = useFilterStore((state) => state.resetPoiFilter);
  const poiLayerVisible = useMapStore((state) => (state.layerSettings.poi ?? defaultLayerSetting("poi")).visible);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusPoint = useMapStore((state) => state.focusPoint);
  const mapSelection = useMapStore((state) => state.selection);
  const setHoveredFeature = useMapStore((state) => state.setHoveredFeature);
  const poiDisplayMode = useMapStore((state) => state.poiDisplayMode);
  const setPoiDisplayMode = useMapStore((state) => state.setPoiDisplayMode);

  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const [view, setView] = useState<PoiView>("list");
  const [activeId, setActiveId] = useState<string | null>(null);
  const selectedPoiId =
    mapSelection?.layerId === "poi" && typeof mapSelection.feature.id === "string"
      ? mapSelection.feature.id
      : activeId;
  const queryValue = queryDraft ?? poiFilter.query;
  const canQuery = Boolean(userId && configured);

  useEffect(() => {
    return () => {
      setHoveredFeature(null);
    };
  }, [setHoveredFeature]);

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

  const currentBounds = useMemo(() => (viewport ? roundBounds(viewport) : null), [viewport]);
  const [searchBounds, setSearchBounds] = useState<Bounds | null>(null);
  const filterKey = `${poiFilter.query}|${poiFilter.sector}|${poiFilter.category}|${adminUnitId ?? ""}`;
  const [boundsFilterKey, setBoundsFilterKey] = useState(filterKey);
  if (boundsFilterKey !== filterKey || (searchBounds === null && currentBounds !== null)) {
    setBoundsFilterKey(filterKey);
    setSearchBounds(currentBounds);
  }
  const boundsOutdated = !adminUnitId && currentBounds !== null && !sameBounds(searchBounds, currentBounds);

  const scope = useMemo<PoiScopeArgs>(
    () => ({
      query: poiFilter.query,
      sector: poiFilter.sector,
      category: poiFilter.category,
      adminUnitId,
      bounds: adminUnitId ? null : searchBounds,
    }),
    [adminUnitId, poiFilter.category, poiFilter.query, poiFilter.sector, searchBounds],
  );

  const statsScope = useMemo<PoiScopeArgs>(
    () => ({
      query: poiFilter.query,
      sector: poiFilter.sector,
      category: poiFilter.category,
      adminUnitId,
      bounds: adminUnitId ? null : currentBounds,
    }),
    [adminUnitId, currentBounds, poiFilter.category, poiFilter.query, poiFilter.sector],
  );

  const catalogQuery = useQuery({
    queryKey: ["poi-catalog", userId, poiFilter.sector],
    queryFn: ({ signal }) => listPoiCatalog(signal, poiFilter.sector || undefined),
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

  const allCategories = catalogQuery.data?.byCategory ?? [];
  const allSectors = catalogQuery.data?.bySector ?? [];
  const quickChipCategories = allCategories.slice(0, TOP_CHIP_CATEGORIES);
  const overflowCategories = allCategories.slice(TOP_CHIP_CATEGORIES);
  const activeOverflowCategory = Boolean(
    poiFilter.category && !quickChipCategories.some((c) => c.category === poiFilter.category),
  );

  const scopeShort =
    usingAdminScope && selectedAdminUnit
      ? selectedAdminUnit.name
      : view === "list"
        ? "khung nhìn đã tìm"
        : "khung nhìn bản đồ";
  const isScopedToCommune = Boolean(usingAdminScope && selectedAdminUnit?.level === "commune");
  const hasFilters = Boolean(queryValue.trim() || poiFilter.sector || poiFilter.category || poiFilter.scope !== "auto");
  const items = listQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const total = listQuery.data?.pages[0]?.total ?? 0;
  const scopeTotal = view === "list" ? listQuery.data?.pages[0]?.total : statsQuery.data?.total;
  const mapLimited = poiLayerVisible && scopeTotal !== undefined && scopeTotal > POI_MAP_LIMIT;

  const viewOptions = useMemo<SegmentedOption<PoiView>[]>(
    () => [
      {
        id: "list",
        label: "Danh sách",
        icon: ListIcon,
        badge: scopeTotal !== undefined ? number.format(scopeTotal) : null,
      },
      {
        id: "stats",
        label: "Thống kê",
        icon: ChartBarIcon,
      },
    ],
    [scopeTotal],
  );

  const aiAnalysisPrompt = useMemo(() => {
    const targetArea =
      usingAdminScope && selectedAdminUnit ? `tại ${selectedAdminUnit.name}` : "trong vùng bản đồ đang mở";
    const secPart = poiFilter.sector ? ` ngành "${poiSectorLabel(poiFilter.sector)}"` : "";
    const catPart = poiFilter.category ? ` thuộc nhóm "${poiFilter.category}"` : "";
    const queryPart = poiFilter.query.trim() ? ` khớp từ khóa "${poiFilter.query.trim()}"` : "";
    return `Phân tích cơ cấu ngành hàng, mật độ tập trung điểm quan tâm${secPart}${catPart}${queryPart} ${targetArea} và đánh giá mức độ cạnh tranh thị trường`;
  }, [poiFilter.category, poiFilter.query, poiFilter.sector, selectedAdminUnit, usingAdminScope]);

  function clearQuery() {
    setQueryDraft(null);
    setPoiFilter({ query: "" });
  }

  const scopeAction: { label: string; run: () => void } | null = adminUnitId
    ? { label: "Tìm theo khung nhìn bản đồ", run: () => setPoiFilter({ scope: "viewport" }) }
    : selectedAdminUnit
      ? { label: `Tìm trong ${selectedAdminUnit.name}`, run: () => setPoiFilter({ scope: "admin" }) }
      : null;

  function pickSector(sector: string) {
    setPoiFilter({ sector, category: "" });
    if (sector) setLayerSetting("poi", { visible: true });
  }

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

  if (!configured || !userId) {
    return (
      <PanelShell>
        <GuestPromptCard
          configured={configured}
          icon={PoiMarkerIcon}
          title="Điểm quan tâm & cơ sở kinh doanh"
          description="Đăng nhập để tìm kiếm cửa hàng, lọc theo nhóm ngành, trực quan hóa bản đồ nhiệt và thống kê mật độ điểm bán."
        />
      </PanelShell>
    );
  }

  return (
    <PanelShell
      onScrollMouseLeave={() => setHoveredFeature(null)}
      stickyTop={
        <>
          <PanelScopeBar
            selectedAdminUnit={selectedAdminUnit}
            usingAdminScope={usingAdminScope}
            zoom={viewport?.zoom ?? null}
            onPickAdminTab={() => onNavigateTab("admin")}
            onChangeMode={(mode) => setPoiFilter({ scope: mode })}
          />

          <form
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = queryValue.trim();
              setQueryDraft(null);
              setPoiFilter({ query: trimmed });
              if (trimmed) setLayerSetting("poi", { visible: true });
            }}
          >
            <PanelSearchInput
              name="poi-query"
              ariaLabel="Tìm địa điểm theo tên"
              placeholder="Tìm quán phở, cà phê, nhà hàng…"
              value={queryValue}
              onChange={(next) => setQueryDraft(next)}
              onClear={clearQuery}
              onBlur={() => {
                if (queryDraft !== null) {
                  const trimmed = queryDraft.trim();
                  setPoiFilter({ query: trimmed });
                  setQueryDraft(null);
                }
              }}
              showReset={hasFilters}
              onReset={() => {
                setQueryDraft(null);
                resetPoiFilter();
              }}
            />
          </form>

          {allSectors.length > 1 && (
            <div className="gis-filter-form" style={{ marginBottom: 0 }}>
              <label>
                <span className="sr-only">Lọc theo ngành kinh doanh</span>
                <span className="gis-field">
                  <select
                    aria-label="Ngành kinh doanh"
                    value={poiFilter.sector}
                    onChange={(event) => pickSector(event.target.value)}
                  >
                    <option value="">Tất cả ngành ({allSectors.length})</option>
                    {allSectors.map(({ sector, count }) => (
                      <option key={sector} value={sector}>
                        {poiSectorLabel(sector)} ({number.format(count)})
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            </div>
          )}

          {allCategories.length > 0 && (
            <div className="gis-chip-strip" role="group" aria-label="Lọc nhanh nhóm địa điểm">
              <button
                type="button"
                className="gis-filter-chip"
                aria-pressed={poiFilter.category === ""}
                onClick={() => pickCategory("")}
              >
                <span>Tất cả</span>
              </button>

              {quickChipCategories.map(({ category, count }) => {
                const active = poiFilter.category === category;
                return (
                  <button
                    key={category}
                    type="button"
                    className="gis-filter-chip"
                    aria-pressed={active}
                    onClick={() => pickCategory(active ? "" : category)}
                  >
                    <i
                      className="gis-chip-dot"
                      style={{ backgroundColor: poiCategoryColor(category) }}
                      aria-hidden="true"
                    />
                    <span>{category}</span>
                    <span className="gis-chip-count">{number.format(count)}</span>
                  </button>
                );
              })}

              {(overflowCategories.length > 0 || activeOverflowCategory) && (
                <select
                  aria-label="Chọn nhóm địa điểm khác"
                  className={styles.moreCategorySelect}
                  data-active={activeOverflowCategory}
                  value={activeOverflowCategory ? poiFilter.category : ""}
                  onChange={(event) => pickCategory(event.target.value)}
                >
                  <option value="">Nhóm khác ({overflowCategories.length})…</option>
                  {overflowCategories.map(({ category, count }) => (
                    <option key={category} value={category}>
                      {category} ({number.format(count)})
                    </option>
                  ))}
                  {activeOverflowCategory &&
                    !overflowCategories.some((c) => c.category === poiFilter.category) && (
                      <option value={poiFilter.category}>{poiFilter.category}</option>
                    )}
                </select>
              )}
            </div>
          )}

          <SegmentedControl
            options={viewOptions}
            value={view}
            onChange={setView}
            ariaLabel="Chế độ xem điểm quan tâm"
            asTabs
          />
        </>
      }
    >
      {!poiLayerVisible ? (
        <PanelStatusBanner
          tone="info"
          message="Lớp địa điểm đang tắt trên bản đồ."
          actions={
            <button
              type="button"
              className="gis-neutral-button gis-compact-button"
              style={{ minHeight: "1.82rem", padding: "0 0.68rem", fontSize: "0.68rem" }}
              onClick={() => setLayerSetting("poi", { visible: true })}
            >
              <EyeIcon size={13} />
              <span>Hiện trên bản đồ</span>
            </button>
          }
        />
      ) : (
        <div className={styles.toolbarRow}>
          <span className={styles.toolbarCount}>
            {view === "list" && total > 0 ? (
              <>
                Hiện {number.format(items.length)} / {number.format(total)} điểm
                {listQuery.isFetching && !listQuery.isFetchingNextPage ? (
                  <span className={styles.updatingTag}> · Đang cập nhật…</span>
                ) : null}
              </>
            ) : (
              "Kiểu hiển thị trên bản đồ"
            )}
          </span>

          <div
            className={styles.displayModeGroup}
            role="group"
            aria-label="Kiểu hiển thị điểm quan tâm trên bản đồ"
          >
            <button
              type="button"
              aria-pressed={poiDisplayMode === "points"}
              onClick={() => setPoiDisplayMode("points")}
            >
              Điểm &amp; cụm
            </button>
            <button
              type="button"
              aria-pressed={poiDisplayMode === "heatmap"}
              onClick={() => setPoiDisplayMode("heatmap")}
            >
              Bản đồ nhiệt
            </button>
          </div>
        </div>
      )}

      {view === "list" && boundsOutdated && (
        <button
          type="button"
          className={styles.refreshPillBtn}
          onClick={() => setSearchBounds(currentBounds)}
        >
          <RefreshIcon size={13} />
          <span>Tìm trong khung nhìn này</span>
        </button>
      )}

      {mapLimited && (
        <PanelStatusBanner
          tone="warning"
          message={`Bản đồ vẽ tối đa ${number.format(POI_MAP_LIMIT)} điểm mỗi lần (danh sách & thống kê vẫn tính đủ ${number.format(scopeTotal ?? 0)} điểm).`}
        />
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
          <PanelStatusBanner
            tone="danger"
            message="Không thể tải danh sách địa điểm lúc này."
            actions={
              <button type="button" className="gis-text-button" onClick={() => void listQuery.refetch()}>
                Thử lại
              </button>
            }
          />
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
            {!poiLayerVisible && (
              <div className="gis-list-header">
                <span>
                  Hiện {number.format(items.length)} / {number.format(total)} địa điểm
                </span>
                {listQuery.isFetching && !listQuery.isFetchingNextPage && (
                  <span className="gis-list-updating">Đang cập nhật…</span>
                )}
              </div>
            )}

            <ul className={styles.poiCardList} aria-label="Kết quả tìm địa điểm">
              {items.map((item) => {
                const locationSubtitle = item.address
                  ? isScopedToCommune || !item.adminUnitName
                    ? item.address
                    : `${item.address} · ${item.adminUnitName}`
                  : isScopedToCommune
                    ? null
                    : (item.adminUnitName ?? "Chưa gắn địa bàn");

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={styles.poiCard}
                      data-active={selectedPoiId === item.id}
                      onMouseEnter={() => {
                        if (poiLayerVisible) setHoveredFeature(poiFeature(item));
                      }}
                      onFocus={() => {
                        if (poiLayerVisible) setHoveredFeature(poiFeature(item));
                      }}
                      onBlur={() => setHoveredFeature(null)}
                      onClick={() => selectItem(item)}
                    >
                      <div className={styles.poiTitleRow}>
                        <strong className={styles.poiTitle}>{item.name}</strong>
                      </div>

                      <div className={styles.poiMetaRow}>
                        <span className={styles.poiCategoryTag}>
                          <i
                            className={styles.categoryDot}
                            style={{ backgroundColor: poiCategoryColor(item.category) }}
                            aria-hidden="true"
                          />
                          <span>{item.category}</span>
                        </span>

                        {locationSubtitle ? (
                          <span className={styles.poiLocationText} title={locationSubtitle}>
                            {locationSubtitle}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {listQuery.isFetchNextPageError && (
              <PanelStatusBanner
                tone="danger"
                message="Không tải thêm được địa điểm."
                actions={
                  <button
                    type="button"
                    className="gis-text-button"
                    onClick={() => void listQuery.fetchNextPage()}
                  >
                    Thử lại
                  </button>
                }
              />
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

            <ContextualAiCta
              label="Phân tích mật độ địa điểm vùng này với AI"
              prompt={aiAnalysisPrompt}
              onNavigateTab={onNavigateTab}
            />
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
        <PanelStatusBanner
          tone="danger"
          message="Không thể tải thống kê địa điểm lúc này."
          actions={
            <button type="button" className="gis-text-button" onClick={() => void statsQuery.refetch()}>
              Thử lại
            </button>
          }
        />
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
          aiPrompt={aiAnalysisPrompt}
          onNavigateTab={onNavigateTab}
        />
      )}
    </PanelShell>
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
  aiPrompt,
  onNavigateTab,
}: {
  stats: PoiStats;
  updating: boolean;
  activeCategory: string;
  onPickCategory: (category: string) => void;
  aiPrompt: string;
  onNavigateTab: FeaturePanelProps["onNavigateTab"];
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

      <ContextualAiCta
        label="Nhờ WebGIS AI phân tích cơ cấu ngành hàng này"
        prompt={aiPrompt}
        onNavigateTab={onNavigateTab}
      />

      <section className="gis-chart-card" aria-labelledby="poi-stats-category">
        <div className="gis-chart-header">
          <h3 id="poi-stats-category">Cơ cấu theo nhóm</h3>
          <span className="gis-chart-meta">{updating ? "Đang cập nhật…" : `${stats.byCategory.length} nhóm`}</span>
        </div>
        <ul className={styles.barList}>
          {stats.byCategory.map(({ category, count }) => {
            const catColor = poiCategoryColor(category);
            return (
              <li key={category}>
                <button
                  type="button"
                  className={styles.barButton}
                  aria-pressed={activeCategory === category}
                  title={activeCategory === category ? "Bỏ lọc nhóm này" : "Lọc theo nhóm này"}
                  onClick={() => onPickCategory(category)}
                >
                  <span className={styles.barLabel}>
                    <span className={styles.barName}>
                      <i className={styles.categoryDot} style={{ backgroundColor: catColor }} aria-hidden="true" />
                      <span>{category}</span>
                    </span>
                    <b>
                      {number.format(count)}{" "}
                      <small>({decimal.format((count / Math.max(stats.total, 1)) * 100)}%)</small>
                    </b>
                  </span>
                  <span className={styles.barTrack} aria-hidden="true">
                    <span
                      className={styles.barFill}
                      style={{ width: `${(count / maxCategory) * 100}%`, backgroundColor: catColor }}
                    />
                  </span>
                </button>
              </li>
            );
          })}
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
                    <span className={styles.barName}>
                      <span>{ward.name}</span>
                    </span>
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
