"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowRightIcon,
  ArrowUpIcon,
  MapViewIcon,
  MessagePlusIcon,
  PinFilledIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  UploadIcon,
  WebgisAiIcon,
} from "@/components/icons";
import { AppLogo } from "@/components/layout/app-logo";
import { usePinnedAdminUnits } from "@/features/admin-units/store";
import type { AdminSearchItem } from "@/features/admin-units/types";
import { listAiConversations } from "@/features/ai-assistant/repository";
import { getWorkspaceSummary } from "@/features/analytics/repository";
import { listOwnCustomLayers } from "@/features/custom-layers/repository";
import { adminLevelLabel } from "@/features/map/types/workspace-contracts";
import { poiCategoryColor } from "@/features/poi/types";
import { useDirectMapPreference } from "./home-preferences";
import { HubAccountMenu } from "./hub-account-menu";
import { HubCommandPalette } from "./hub-command-search";
import {
  AdminLineageFeatureStage,
  AiWorkflowSchematic,
  DualSpatialMediaShowcase,
  HeroVisualShowcase,
  IsometricLayerStackCard,
} from "./hub-visual-diagrams";
import styles from "./workspace-hub.module.css";

const numberFmt = new Intl.NumberFormat("vi-VN");
const percentFmt = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dateFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const HERO_PROMPT_SUGGESTIONS = [
  {
    short: "Vùng trống cà phê",
    full: "Tìm phường đông dân, thu nhập cao nhưng ít quán cà phê tại Hà Nội",
  },
  {
    short: "F&B nội thành",
    full: "So sánh quy mô dân số và mật độ F&B các phường trung tâm Hà Nội",
  },
  {
    short: "1 km Hồ Gươm",
    full: "Phân tích thị trường bán kính 1 km và đa vành đai quanh Hồ Hoàn Kiếm",
  },
  {
    short: "Sáp nhập 07/2025",
    full: "Tổng quan biến động sáp nhập các tỉnh thành từ mốc 07/2025",
  },
] as const;

type DockTabId = "sessions" | "pinned" | "layers";
type HubSectionId = "tong-quan" | "tinh-nang" | "tro-ly-ai" | "cua-ban";

const HUB_NAV_ITEMS: readonly { id: HubSectionId; label: string }[] = [
  { id: "tong-quan", label: "Tổng quan" },
  { id: "tinh-nang", label: "Tính năng" },
  { id: "tro-ly-ai", label: "WebGIS AI" },
  { id: "cua-ban", label: "Của bạn" },
];

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const date = new Date(ts);
  const now = new Date();
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return "Hôm nay";
  }
  return dateFmt.format(date);
}

function buildUnitHref(unit: AdminSearchItem): string {
  const isHistorical = Boolean(unit.validTo && unit.validFrom);
  return isHistorical
    ? `/map?unit=${encodeURIComponent(unit.id)}&date=${encodeURIComponent(unit.validFrom!)}`
    : `/map?unit=${encodeURIComponent(unit.id)}`;
}

export function WorkspaceHub({
  userId,
  userEmail,
  configured,
  mapEnabled,
  forceHub,
  authAction,
}: {
  userId: string;
  userEmail: string | null;
  configured: boolean;
  mapEnabled: boolean;
  forceHub: boolean;
  authAction: ReactNode;
}) {
  const router = useRouter();
  const { preferDirectMap, setPreferDirectMap } = useDirectMapPreference(userId);
  const { pinnedUnits, togglePinnedUnit } = usePinnedAdminUnits(userId);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [aiDraft, setAiDraft] = useState("");
  const [dockTab, setDockTab] = useState<DockTabId>("sessions");
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<HubSectionId>("tong-quan");

  const shouldAutoRedirect = !forceHub && preferDirectMap;

  useEffect(() => {
    if (shouldAutoRedirect) {
      router.replace("/map");
    }
  }, [router, shouldAutoRedirect]);

  useEffect(() => {
    if (shouldAutoRedirect) return;

    let rafId = 0;
    function syncScrollState() {
      rafId = 0;
      const y = window.scrollY;
      setIsScrolled(y > 10);

      if (y > 140 && window.innerHeight + y >= document.documentElement.scrollHeight - 48) {
        setActiveSection("cua-ban");
        return;
      }

      let current: HubSectionId = "tong-quan";
      if (y > 120) {
        for (const item of HUB_NAV_ITEMS) {
          const el = document.getElementById(item.id);
          if (el && el.getBoundingClientRect().top <= 160) {
            current = item.id;
          }
        }
      }
      setActiveSection(current);
    }

    function onScroll() {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(syncScrollState);
      }
    }

    syncScrollState();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [shouldAutoRedirect]);

  const canQuery = Boolean(userId && configured && !shouldAutoRedirect);

  const summaryQuery = useQuery({
    queryKey: ["workspace-summary", userId],
    queryFn: ({ signal }) => getWorkspaceSummary(signal),
    enabled: canQuery,
    staleTime: 2 * 60_000,
  });

  const conversationsQuery = useQuery({
    queryKey: ["ai-conversations", userId],
    queryFn: ({ signal }) => listAiConversations(userId, signal),
    enabled: canQuery,
    staleTime: 60_000,
  });

  const customLayersQuery = useQuery({
    queryKey: ["custom-layers", userId],
    queryFn: ({ signal }) => listOwnCustomLayers(userId, signal),
    enabled: canQuery,
    staleTime: 60_000,
  });

  function launchAiPrompt(rawPrompt: string) {
    const clean = rawPrompt.trim();
    if (!clean) {
      router.push("/map?tab=ai");
      return;
    }
    router.push(`/map?tab=ai&prompt=${encodeURIComponent(clean.slice(0, 500))}`);
  }

  function handleHeroPromptSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    launchAiPrompt(aiDraft);
  }

  const allConversations = useMemo(() => conversationsQuery.data ?? [], [conversationsQuery.data]);
  const allCustomLayers = useMemo(() => customLayersQuery.data ?? [], [customLayersQuery.data]);

  if (shouldAutoRedirect) {
    return (
      <div className={styles.page}>
        <div className={styles.ambientBackdrop} aria-hidden="true" />
        <div className={styles.redirectViewport}>
          <div className={`${styles.surfaceCard} ${styles.redirectCard}`} role="status">
            <SpinnerIcon size={22} className="animate-spin text-[#067a5f]" />
            <p>Đang mở Bản đồ phân tích…</p>
            <Link href="/map" className={styles.btnPrimary}>
              <MapViewIcon size={15} />
              <span>Mở ngay</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const summary = summaryQuery.data;
  const maxCategoryCount =
    summary?.poiCategories.reduce((max, item) => Math.max(max, item.count), 1) ?? 1;
  const totalPoisForShare = Math.max(summary?.pois ?? 0, 1);

  return (
    <div className={styles.page}>
      <div className={styles.ambientBackdrop} aria-hidden="true" />

      {/* ==================== STICKY TOP BAR ==================== */}
      <header className={styles.topbarSticky} data-scrolled={isScrolled}>
        <div className={styles.topbarInner}>
          <Link href="/?hub=1" className={styles.brandLink}>
            <AppLogo size={32} tone="brand" className={styles.brandLogo} />
            <span className={styles.brandName}>WebGIS</span>
          </Link>

          <nav className={styles.topNavLinks} aria-label="Điều hướng trang chủ">
            {HUB_NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  data-active={isActive}
                  aria-current={isActive ? "location" : undefined}
                  className={styles.topNavLink}
                  onClick={() => setActiveSection(item.id)}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className={styles.topRightCluster}>
            <button
              type="button"
              className={styles.topSearchPill}
              aria-label="Tìm kiếm địa bàn và lệnh"
              onClick={() => setPaletteOpen(true)}
            >
              <SearchIcon size={15} stroke={1.9} />
              <span className={styles.topSearchLabel}>Tìm kiếm…</span>
            </button>

            <Link href="/map" className={styles.btnPrimary}>
              <MapViewIcon size={15} />
              <span>Mở Bản đồ</span>
            </Link>

            <HubAccountMenu
              userEmail={userEmail}
              preferDirectMap={preferDirectMap}
              onTogglePreferDirectMap={() => setPreferDirectMap(!preferDirectMap)}
              authAction={authAction}
            />
          </div>
        </div>
      </header>

      <main className={`${styles.container} ${styles.mainFlow}`}>
        {(!configured || !mapEnabled) && (
          <div className={styles.noticeBar} role="status">
            {!configured
              ? "Chưa kết nối dịch vụ dữ liệu máy chủ."
              : "Bản đồ nền đang ở chế độ mô phỏng ngoại tuyến."}
          </div>
        )}

        {/* ==================== 1. EDITORIAL HERO ==================== */}
        <section id="tong-quan" className={styles.showcaseSection} aria-labelledby="hero-showcase-heading">
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <h1 id="hero-showcase-heading" className={styles.heroTitle}>
                Phân tích không gian
                <br />
                &amp; thị trường <span className={styles.heroAccentWord}>Việt Nam</span>
              </h1>

              <form onSubmit={handleHeroPromptSubmit} className={styles.aiComposer}>
                <label htmlFor="hero-ai-input" className="sr-only">
                  Đặt câu hỏi phân tích thị trường cùng WebGIS AI
                </label>
                <span className={styles.aiComposerIcon} aria-hidden="true">
                  <WebgisAiIcon size={20} />
                </span>
                <input
                  id="hero-ai-input"
                  type="text"
                  value={aiDraft}
                  className={styles.aiInput}
                  placeholder="Hỏi vị trí, dân cư, mật độ F&B…"
                  autoComplete="off"
                  onChange={(event) => setAiDraft(event.target.value)}
                />
                <button type="submit" className={styles.aiSendBtn} aria-label="Phân tích">
                  <ArrowUpIcon size={15} stroke={2.2} />
                </button>
              </form>

              <div className={styles.heroPromptChips} aria-label="Câu hỏi mẫu">
                {HERO_PROMPT_SUGGESTIONS.map((item) => (
                  <button
                    key={item.short}
                    type="button"
                    className={styles.promptChip}
                    onClick={() => launchAiPrompt(item.full)}
                  >
                    {item.short}
                  </button>
                ))}
              </div>

              <div className={styles.heroMetrics} aria-label="Quy mô dữ liệu">
                <Link href="/map?tab=admin" className={styles.heroMetricItem}>
                  <span className={styles.heroMetricVal}>
                    {summary ? numberFmt.format(summary.adminUnits) : "34 · 3.321"}
                  </span>
                  <span className={styles.heroMetricLabel}>
                    {summary ? "Địa bàn" : "Tỉnh · Phường/Xã"}
                  </span>
                </Link>

                <Link href="/map?tab=poi" className={styles.heroMetricItem}>
                  <span className={styles.heroMetricVal}>
                    {summary ? numberFmt.format(summary.pois) : "73.800+"}
                  </span>
                  <span className={styles.heroMetricLabel}>Điểm POI</span>
                </Link>

                <Link href="/map?tab=admin" className={styles.heroMetricItem}>
                  <span className={`${styles.heroMetricVal} ${summary ? "" : styles.mono}`}>
                    {summary ? numberFmt.format(summary.demographics) : "2020–2025"}
                  </span>
                  <span className={styles.heroMetricLabel}>
                    {summary ? "Bản ghi dân cư" : "Chuỗi dân cư"}
                  </span>
                </Link>
              </div>
            </div>

            <HeroVisualShowcase />
          </div>
        </section>

        {/* ==================== 2. BENTO CAPABILITIES ==================== */}
        <section id="tinh-nang" className={`${styles.showcaseSection} ${styles.bentoStack}`} aria-label="Tính năng cốt lõi">
          <AdminLineageFeatureStage />
          <DualSpatialMediaShowcase />
        </section>

        {/* ==================== 3. WEBGIS AI DARK STUDIO ==================== */}
        <section id="tro-ly-ai" className={styles.showcaseSection} aria-label="WebGIS AI">
          <AiWorkflowSchematic
            onLaunchPrompt={launchAiPrompt}
            poiCategories={summary?.poiCategories}
          />
        </section>

        {/* ==================== 4. POI STRUCTURE & ISO LAYER STACK ==================== */}
        <section id="du-lieu" className={styles.showcaseSection} aria-label="Cơ cấu POI và chồng lớp GeoJSON">
          <div className={styles.dataSplit}>
            <article className={`${styles.surfaceCard} ${styles.panelPad}`}>
              <div className={styles.panelHead}>
                <h3 className={styles.panelTitle}>
                  <span>Cơ cấu POI</span>
                  {summary && <span className={styles.panelCount}>{numberFmt.format(summary.pois)}</span>}
                </h3>

                <Link href="/map?tab=poi" className={styles.btnGhost}>
                  <span>Mở lớp POI</span>
                  <ArrowRightIcon size={12} />
                </Link>
              </div>

              {!configured ? (
                <div className={styles.noticeBar}>Chưa kết nối dữ liệu.</div>
              ) : summaryQuery.isPending ? (
                <div className={styles.poiList}>
                  <div className={styles.skeletonBox} style={{ height: 28 }} />
                  <div className={styles.skeletonBox} style={{ height: 28 }} />
                  <div className={styles.skeletonBox} style={{ height: 28 }} />
                  <div className={styles.skeletonBox} style={{ height: 28 }} />
                  <div className={styles.skeletonBox} style={{ height: 28 }} />
                </div>
              ) : summaryQuery.isError ? (
                <div className={styles.noticeBar}>
                  <span>Lỗi tải dữ liệu.</span>
                  <button
                    type="button"
                    className={styles.btnGhost}
                    onClick={() => void summaryQuery.refetch()}
                  >
                    <RefreshIcon size={13} />
                    <span>Thử lại</span>
                  </button>
                </div>
              ) : summary && summary.poiCategories.length > 0 ? (
                <div className={styles.poiList}>
                  {summary.poiCategories.map((cat) => {
                    const widthPct = Math.max(4, Math.round((cat.count / maxCategoryCount) * 100));
                    const sharePct = (cat.count / totalPoisForShare) * 100;
                    const color = poiCategoryColor(cat.category);

                    return (
                      <Link
                        key={cat.category}
                        href={`/map?tab=poi&poiCategory=${encodeURIComponent(cat.category)}`}
                        className={styles.poiRow}
                      >
                        <span className={styles.poiLabel}>
                          <span
                            className={styles.poiDot}
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span>{cat.category}</span>
                        </span>

                        <span className={styles.poiTrack} aria-hidden="true">
                          <span
                            className={styles.poiFill}
                            style={{ width: `${widthPct}%`, backgroundColor: color }}
                          />
                        </span>

                        <span className={styles.poiNum}>
                          {numberFmt.format(cat.count)}
                          <small>{percentFmt.format(sharePct)}%</small>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.noticeBar}>Chưa có dữ liệu điểm quan tâm.</div>
              )}
            </article>

            <IsometricLayerStackCard />
          </div>
        </section>

        {/* ==================== 5. PERSONAL WORKSPACE DOCK ==================== */}
        <section id="cua-ban" className={styles.showcaseSection} aria-labelledby="dock-heading">
          <div className={`${styles.surfaceCard} ${styles.workspaceDock}`}>
            <div className={styles.dockHead}>
              <h2 id="dock-heading" className={styles.panelTitle}>
                Của bạn
              </h2>

              <div className={styles.dockControls}>
                <div className={styles.segmented} role="tablist" aria-label="Dữ liệu đã lưu">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dockTab === "sessions"}
                    className={styles.segBtn}
                    onClick={() => setDockTab("sessions")}
                  >
                    Phiên AI · {allConversations.length}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dockTab === "pinned"}
                    className={styles.segBtn}
                    onClick={() => setDockTab("pinned")}
                  >
                    Đã ghim · {pinnedUnits.length}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dockTab === "layers"}
                    className={styles.segBtn}
                    onClick={() => setDockTab("layers")}
                  >
                    Lớp riêng · {allCustomLayers.length}
                  </button>
                </div>

                {dockTab === "sessions" ? (
                  <Link href="/map?tab=ai&chat=__new__" className={styles.btnGhost}>
                    <MessagePlusIcon size={13} />
                    <span>Phiên mới</span>
                  </Link>
                ) : dockTab === "pinned" ? (
                  <Link href="/map?tab=admin" className={styles.btnGhost}>
                    <SearchIcon size={13} />
                    <span>Tra cứu</span>
                  </Link>
                ) : (
                  <Link href="/map?tab=custom-layers" className={styles.btnGhost}>
                    <UploadIcon size={13} />
                    <span>Tải lớp</span>
                  </Link>
                )}
              </div>
            </div>

            <div className={styles.dockItemsGrid}>
              {dockTab === "sessions" && (
                <>
                  {!configured ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa kết nối lưu trữ.</span>
                    </div>
                  ) : conversationsQuery.isPending ? (
                    <>
                      <div className={styles.skeletonBox} style={{ height: 84 }} />
                      <div className={styles.skeletonBox} style={{ height: 84 }} />
                      <div className={styles.skeletonBox} style={{ height: 84 }} />
                    </>
                  ) : allConversations.length === 0 ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa có phiên phân tích nào.</span>
                      <Link href="/map?tab=ai&chat=__new__" className={`${styles.btnPrimary} ${styles.btnPrimarySm}`}>
                        <span>Tạo phiên mới</span>
                        <ArrowRightIcon size={13} />
                      </Link>
                    </div>
                  ) : (
                    allConversations.slice(0, 6).map((conv) => (
                      <Link
                        key={conv.id}
                        href={`/map?tab=ai&chat=${encodeURIComponent(conv.id)}`}
                        className={styles.dockItemCard}
                      >
                        <div className={styles.dockItemTitle}>
                          <strong title={conv.title}>{conv.title}</strong>
                          {conv.isPinned ? (
                            <PinFilledIcon size={13} style={{ color: "#067a5f", flex: "none" }} />
                          ) : (
                            <ArrowRightIcon size={14} style={{ color: "#6a7f91", flex: "none" }} />
                          )}
                        </div>

                        <div className={styles.dockItemMeta}>
                          <span className={styles.metaTag}>{conv.contextUnitName ?? "Toàn quốc"}</span>
                          <span>
                            {numberFmt.format(conv.messageCount)} tin · {formatShortDate(conv.lastMessageAt ?? conv.updatedAt)}
                          </span>
                        </div>
                      </Link>
                    ))
                  )}
                </>
              )}

              {dockTab === "pinned" && (
                <>
                  {pinnedUnits.length === 0 ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa có địa bàn đã ghim.</span>
                      <Link href="/map?tab=admin" className={styles.btnGhost}>
                        <span>Tìm địa bàn</span>
                        <ArrowRightIcon size={13} />
                      </Link>
                    </div>
                  ) : (
                    pinnedUnits.slice(0, 6).map((unit) => (
                      <div key={unit.id} className={styles.dockItemCard}>
                        <Link
                          href={buildUnitHref(unit)}
                          style={{ textDecoration: "none", color: "inherit" }}
                        >
                          <div className={styles.dockItemTitle}>
                            <strong title={unit.name}>{unit.name}</strong>
                            <ArrowRightIcon size={14} style={{ color: "#6a7f91", flex: "none" }} />
                          </div>
                        </Link>

                        <div className={styles.dockItemMeta}>
                          <span className={styles.metaTag}>
                            {adminLevelLabel(unit.level)} · {unit.code}
                          </span>
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button
                              type="button"
                              className={styles.btnGhostSm}
                              onClick={() =>
                                launchAiPrompt(`Phân tích nhân khẩu học và mật độ điểm bán tại ${unit.name}`)
                              }
                            >
                              Hỏi AI
                            </button>
                            <button
                              type="button"
                              className={styles.btnGhostSm}
                              style={{ color: "#b43624" }}
                              onClick={() => togglePinnedUnit(unit)}
                            >
                              Bỏ ghim
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {dockTab === "layers" && (
                <>
                  {!configured ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa kết nối dữ liệu.</span>
                    </div>
                  ) : customLayersQuery.isPending ? (
                    <>
                      <div className={styles.skeletonBox} style={{ height: 84 }} />
                      <div className={styles.skeletonBox} style={{ height: 84 }} />
                      <div className={styles.skeletonBox} style={{ height: 84 }} />
                    </>
                  ) : allCustomLayers.length === 0 ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa có lớp GeoJSON riêng.</span>
                      <Link href="/map?tab=custom-layers" className={styles.btnGhost}>
                        <UploadIcon size={13} />
                        <span>Tải tệp GeoJSON</span>
                      </Link>
                    </div>
                  ) : (
                    allCustomLayers.slice(0, 6).map((layer) => (
                      <Link
                        key={layer.id}
                        href={`/map?tab=custom-layers&layer=${encodeURIComponent(layer.slug)}`}
                        className={styles.dockItemCard}
                      >
                        <div className={styles.dockItemTitle}>
                          <strong title={layer.name}>{layer.name}</strong>
                          <ArrowRightIcon size={14} style={{ color: "#6a7f91", flex: "none" }} />
                        </div>

                        <div className={styles.dockItemMeta}>
                          <span className={styles.metaTag}>GeoJSON</span>
                          <span>{formatShortDate(layer.updatedAt)}</span>
                        </div>
                      </Link>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        <footer className={styles.showcaseFooter}>
          <span className={styles.footerBrand}>
            <AppLogo size={18} tone="brand" />
            <span>WebGIS</span>
          </span>
          <div className={styles.footerQuickLinks}>
            <Link href="/map">Bản đồ</Link>
            <Link href="/map?preset=hanoi-fnb">F&amp;B</Link>
            <Link href="/map?preset=admin-lineage">Địa giới 07/2025</Link>
            <Link href="/map?preset=h3-hotspot">Lưới H3</Link>
            <Link href="/map?preset=buffer-site">Bán kính</Link>
          </div>
        </footer>
      </main>

      <HubCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        userId={userId}
        configured={configured}
        onLaunchAi={launchAiPrompt}
      />
    </div>
  );
}
