"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowRightIcon,
  ArrowUpIcon,
  ChartBarIcon,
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
import { displayUserName, HubAccountMenu } from "./hub-account-menu";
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
    short: "Vùng trống cà phê Hà Nội",
    full: "Tìm phường đông dân, thu nhập cao nhưng ít quán cà phê tại Hà Nội",
  },
  {
    short: "So sánh F&B nội thành",
    full: "So sánh quy mô dân số và mật độ F&B các phường trung tâm Hà Nội",
  },
  {
    short: "Bán kính 1 km Hồ Gươm",
    full: "Phân tích thị trường bán kính 1 km và đa vành đai quanh Hồ Hoàn Kiếm",
  },
  {
    short: "Sáp nhập tỉnh 07/2025",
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

function cleanSnippet(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*`_~>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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
      setIsScrolled(y > 8);

      const nearBottom =
        window.innerHeight + y >= document.documentElement.scrollHeight - 48;
      if (nearBottom) {
        setActiveSection("cua-ban");
        return;
      }

      let current: HubSectionId = "tong-quan";
      for (const item of HUB_NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= 148) {
          current = item.id;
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

  function handleHeroPromptKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      launchAiPrompt(aiDraft);
    }
  }

  const allConversations = useMemo(() => conversationsQuery.data ?? [], [conversationsQuery.data]);
  const allCustomLayers = useMemo(() => customLayersQuery.data ?? [], [customLayersQuery.data]);

  if (shouldAutoRedirect) {
    return (
      <div className={styles.page}>
        <div className={styles.ambientBackdrop} aria-hidden="true" />
        <div className={styles.redirectViewport}>
          <div className={styles.glassPanel} style={{ padding: "1.6rem 2rem", textAlign: "center", maxWidth: 360 }} role="status">
            <SpinnerIcon size={22} className="mx-auto animate-spin text-[#08876a]" />
            <p style={{ margin: "0.75rem 0 1rem", fontWeight: 680 }}>Đang mở Bản đồ phân tích…</p>
            <Link href="/map" className={styles.btnAccent}>
              <MapViewIcon size={15} />
              <span>Mở ngay</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const userName = displayUserName(userEmail);
  const summary = summaryQuery.data;
  const topCategory = summary?.poiCategories[0] ?? null;
  const maxCategoryCount =
    summary?.poiCategories.reduce((max, item) => Math.max(max, item.count), 1) ?? 1;
  const totalPoisForShare = Math.max(summary?.pois ?? 0, 1);

  return (
    <div className={styles.page}>
      <div className={styles.ambientBackdrop} aria-hidden="true" />

      {/* ==================== STICKY LIQUID GLASS TOP BAR ==================== */}
      <header className={styles.topbarSticky} data-scrolled={isScrolled}>
        <div className={styles.topbarInner}>
          <div className={styles.topLeftCluster}>
            <Link href="/?hub=1" className={styles.brandLink}>
              <AppLogo size={36} tone="brand" className={styles.brandLogo} />
              <span className={styles.brandText}>
                <strong>WebGIS</strong>
                <small>Thị trường Việt Nam</small>
              </span>
            </Link>

            <span className={`${styles.topDivider} ${styles.topNavDivider}`} aria-hidden="true" />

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
          </div>

          <div className={styles.topRightCluster}>
            <button
              type="button"
              className={styles.topSearchPill}
              aria-label="Tìm nhanh địa bàn và lệnh (Ctrl K)"
              onClick={() => setPaletteOpen(true)}
            >
              <span className={styles.topSearchLead}>
                <SearchIcon size={14} />
                <span className={styles.topSearchLabel}>Tìm địa bàn, lệnh…</span>
              </span>
              <kbd className={styles.glassKbd}>Ctrl K</kbd>
            </button>

            <Link href="/map" className={styles.topMapCta}>
              <MapViewIcon size={15} />
              <span>Mở Bản đồ</span>
            </Link>

            <span className={`${styles.topDivider} ${styles.topAccountDivider}`} aria-hidden="true" />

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
          <div className={styles.glassNotice} role="status">
            {!configured
              ? "Chưa kết nối dịch vụ dữ liệu máy chủ."
              : "Bản đồ nền đang ở chế độ mô phỏng ngoại tuyến."}
          </div>
        )}

        {/* ==================== 1. HERO SHOWCASE & AI LAUNCHER ==================== */}
        <section id="tong-quan" className={styles.showcaseSection} aria-labelledby="hero-showcase-heading">
          <div className={styles.heroGrid}>
            <div className={`${styles.glassPanel} ${styles.heroLeft}`}>
              <div className={styles.heroHeadGroup}>
                <span className={styles.welcomeTag}>
                  <WebgisAiIcon size={13} />
                  <span>Xin chào, {userName}</span>
                </span>

                <h1 id="hero-showcase-heading" className={styles.heroTitle}>
                  Bản đồ phân tích không gian &amp; thị trường Việt Nam
                </h1>
              </div>

              <div className={styles.heroComposerBlock}>
                <form onSubmit={handleHeroPromptSubmit} className={styles.heroPromptWell}>
                  <label htmlFor="hero-ai-input" className="sr-only">
                    Đặt câu hỏi phân tích thị trường cùng WebGIS AI
                  </label>
                  <textarea
                    id="hero-ai-input"
                    ref={textareaRef}
                    rows={2}
                    value={aiDraft}
                    className={styles.heroTextarea}
                    placeholder="Hỏi WebGIS AI để tìm mặt bằng, đối chiếu dân cư hoặc mở lớp bản đồ…"
                    onChange={(event) => {
                      setAiDraft(event.target.value);
                      event.currentTarget.style.height = "auto";
                      event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 88)}px`;
                    }}
                    onKeyDown={handleHeroPromptKeyDown}
                  />

                  <div className={styles.heroPromptBar}>
                    <span className={styles.heroPromptHint}>
                      <kbd className={styles.glassKbd}>Enter</kbd>
                      <span>để phân tích nhanh</span>
                    </span>

                    <button type="submit" className={styles.heroSubmitBtn}>
                      <span>Phân tích</span>
                      <ArrowUpIcon size={13} />
                    </button>
                  </div>
                </form>

                <div className={styles.heroPromptChips} aria-label="Câu hỏi mẫu">
                  {HERO_PROMPT_SUGGESTIONS.map((item) => (
                    <button
                      key={item.short}
                      type="button"
                      className={styles.promptChip}
                      onClick={() => launchAiPrompt(item.full)}
                    >
                      <span>{item.short}</span>
                      <ArrowRightIcon size={12} className={styles.promptChipArrow} />
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.heroKpiStrip} aria-label="Quy mô dữ liệu">
                <Link href="/map?tab=admin" className={styles.heroKpiItem}>
                  <strong>{summary ? numberFmt.format(summary.adminUnits) : "3.355+"}</strong>
                  <small>Địa bàn</small>
                </Link>

                <Link href="/map?tab=poi" className={styles.heroKpiItem}>
                  <strong>{summary ? numberFmt.format(summary.pois) : "73.800+"}</strong>
                  <small>Điểm POI</small>
                </Link>

                <Link href="/map?tab=admin" className={styles.heroKpiItem}>
                  <strong>{summary ? numberFmt.format(summary.demographics) : "2020 - 2025"}</strong>
                  <small>Bản ghi dân cư</small>
                </Link>

                <Link
                  href={
                    topCategory
                      ? `/map?tab=poi&poiCategory=${encodeURIComponent(topCategory.category)}`
                      : "/map?preset=h3-hotspot"
                  }
                  className={styles.heroKpiItem}
                  title={topCategory ? `Ngành dẫn đầu: ${topCategory.category}` : undefined}
                >
                  <strong>
                    {topCategory ? numberFmt.format(topCategory.count) : "16 cấp"}
                  </strong>
                  <small>{topCategory?.category ?? "Lưới nhiệt H3"}</small>
                </Link>
              </div>
            </div>

            <HeroVisualShowcase />
          </div>
        </section>

        {/* ==================== 2. DIAGRAMS & 3D FEATURE SHOWCASE ==================== */}
        <section id="tinh-nang" className={styles.showcaseSection} aria-label="Sơ đồ tính năng cốt lõi">
          <AdminLineageFeatureStage />
          <DualSpatialMediaShowcase />
        </section>

        {/* ==================== 3. WEBGIS AI VISUAL PIPELINE ==================== */}
        <section id="tro-ly-ai" className={styles.showcaseSection} aria-label="Sơ đồ WebGIS AI">
          <AiWorkflowSchematic onLaunchPrompt={launchAiPrompt} />
        </section>

        {/* ==================== 4. LAYER STACK & LIVE POI INDUSTRY CHART ==================== */}
        <section className={styles.showcaseSection} aria-label="Chồng lớp dữ liệu và cơ cấu POI">
          <div className={styles.architectureSplit}>
            <IsometricLayerStackCard />

            <article className={`${styles.glassPanel} ${styles.poiChartCard}`}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 720, display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                  <ChartBarIcon size={18} />
                  <span>Cơ cấu Điểm quan tâm</span>
                </h3>

                <Link href="/map?tab=poi" className={styles.btnGlassSm}>
                  <span>Mở lớp POI</span>
                  <ArrowRightIcon size={12} />
                </Link>
              </div>

              {!configured ? (
                <div className={styles.glassNotice}>Chưa kết nối dữ liệu.</div>
              ) : summaryQuery.isPending ? (
                <div className={styles.poiBarsList}>
                  <div className={styles.glassSkeleton} style={{ height: "3rem" }} />
                  <div className={styles.glassSkeleton} style={{ height: "3rem" }} />
                  <div className={styles.glassSkeleton} style={{ height: "3rem" }} />
                  <div className={styles.glassSkeleton} style={{ height: "3rem" }} />
                </div>
              ) : summaryQuery.isError ? (
                <div className={styles.glassNotice} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>Lỗi tải dữ liệu.</span>
                  <button
                    type="button"
                    className={styles.btnGlassSm}
                    onClick={() => void summaryQuery.refetch()}
                  >
                    <RefreshIcon size={13} />
                    <span>Thử lại</span>
                  </button>
                </div>
              ) : summary && summary.poiCategories.length > 0 ? (
                <div className={styles.poiBarsList}>
                  {summary.poiCategories.map((cat) => {
                    const widthPct = Math.max(4, Math.round((cat.count / maxCategoryCount) * 100));
                    const sharePct = (cat.count / totalPoisForShare) * 100;
                    const color = poiCategoryColor(cat.category);

                    return (
                      <Link
                        key={cat.category}
                        href={`/map?tab=poi&poiCategory=${encodeURIComponent(cat.category)}`}
                        className={styles.poiBarItem}
                      >
                        <div className={styles.poiBarTop}>
                          <span className={styles.poiBarName}>
                            <span
                              className={styles.poiDot}
                              style={{ backgroundColor: color }}
                              aria-hidden="true"
                            />
                            <span>{cat.category}</span>
                          </span>
                          <span className={styles.tabular}>
                            <strong>{numberFmt.format(cat.count)}</strong>{" "}
                            <small style={{ color: "#516d81" }}>{percentFmt.format(sharePct)}%</small>
                          </span>
                        </div>

                        <div className={styles.poiBarTrack} aria-hidden="true">
                          <div
                            className={styles.poiBarFill}
                            style={{ width: `${widthPct}%`, backgroundColor: color }}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </article>
          </div>
        </section>

        {/* ==================== 5. COMPACT PERSONAL WORKSPACE DOCK ==================== */}
        <section id="cua-ban" className={styles.showcaseSection} aria-labelledby="dock-heading">
          <div className={`${styles.glassPanel} ${styles.workspaceDock}`}>
            <div className={styles.dockHead}>
              <h2 id="dock-heading" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 720 }}>
                Đã lưu gần đây
              </h2>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
                <div className={styles.liquidSegmented} role="tablist" aria-label="Tài liệu đã lưu">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dockTab === "sessions"}
                    className={styles.liquidSegBtn}
                    onClick={() => setDockTab("sessions")}
                  >
                    Phiên AI ({allConversations.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dockTab === "pinned"}
                    className={styles.liquidSegBtn}
                    onClick={() => setDockTab("pinned")}
                  >
                    Đã ghim ({pinnedUnits.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dockTab === "layers"}
                    className={styles.liquidSegBtn}
                    onClick={() => setDockTab("layers")}
                  >
                    Lớp riêng ({allCustomLayers.length})
                  </button>
                </div>

                {dockTab === "sessions" ? (
                  <Link href="/map?tab=ai&chat=__new__" className={styles.btnGlassSm}>
                    <MessagePlusIcon size={13} />
                    <span>Phiên mới</span>
                  </Link>
                ) : dockTab === "pinned" ? (
                  <Link href="/map?tab=admin" className={styles.btnGlassSm}>
                    <SearchIcon size={13} />
                    <span>Tra cứu</span>
                  </Link>
                ) : (
                  <Link href="/map?tab=custom-layers" className={styles.btnGlassSm}>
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
                      <div className={styles.glassSkeleton} style={{ height: "4.6rem" }} />
                      <div className={styles.glassSkeleton} style={{ height: "4.6rem" }} />
                      <div className={styles.glassSkeleton} style={{ height: "4.6rem" }} />
                    </>
                  ) : allConversations.length === 0 ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa có phiên phân tích nào.</span>
                      <Link href="/map?tab=ai&chat=__new__" className={styles.btnAccent}>
                        <span>Tạo phiên mới</span>
                        <ArrowRightIcon size={14} />
                      </Link>
                    </div>
                  ) : (
                    allConversations.slice(0, 6).map((conv) => {
                      const snippet = cleanSnippet(conv.lastMessagePreview);
                      return (
                        <Link
                          key={conv.id}
                          href={`/map?tab=ai&chat=${encodeURIComponent(conv.id)}`}
                          className={styles.dockItemCard}
                        >
                          <div>
                            <div className={styles.dockItemTitle}>
                              <strong>{conv.title}</strong>
                              {conv.isPinned ? (
                                <PinFilledIcon size={13} style={{ color: "#08876a", flex: "none" }} />
                              ) : (
                                <ArrowRightIcon size={13} style={{ color: "#516d81", flex: "none" }} />
                              )}
                            </div>
                            {snippet && <p className={styles.dockItemSnippet}>{snippet}</p>}
                          </div>

                          <div className={styles.dockItemMeta}>
                            <span>{conv.contextUnitName ?? "Toàn cục"}</span>
                            <span>
                              {numberFmt.format(conv.messageCount)} tin · {formatShortDate(conv.lastMessageAt ?? conv.updatedAt)}
                            </span>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </>
              )}

              {dockTab === "pinned" && (
                <>
                  {pinnedUnits.length === 0 ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa có địa bàn đã ghim.</span>
                      <Link href="/map?tab=admin" className={styles.btnGlass}>
                        <span>Tìm địa bàn</span>
                        <ArrowRightIcon size={14} />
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
                            <strong>{unit.name}</strong>
                            <ArrowRightIcon size={13} style={{ color: "#516d81", flex: "none" }} />
                          </div>
                          <p className={styles.dockItemSnippet}>
                            {adminLevelLabel(unit.level)} · Mã {unit.code}
                          </p>
                        </Link>

                        <div className={styles.dockItemMeta}>
                          <button
                            type="button"
                            className={styles.btnGlassSm}
                            style={{ height: "1.5rem", fontSize: "0.68rem" }}
                            onClick={() =>
                              launchAiPrompt(`Phân tích nhân khẩu học và mật độ điểm bán tại ${unit.name}`)
                            }
                          >
                            Hỏi AI
                          </button>
                          <button
                            type="button"
                            className={styles.btnGlassSm}
                            style={{ height: "1.5rem", fontSize: "0.68rem", color: "#b43c24" }}
                            onClick={() => togglePinnedUnit(unit)}
                          >
                            Bỏ ghim
                          </button>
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
                      <div className={styles.glassSkeleton} style={{ height: "4.6rem" }} />
                      <div className={styles.glassSkeleton} style={{ height: "4.6rem" }} />
                    </>
                  ) : allCustomLayers.length === 0 ? (
                    <div className={styles.dockEmpty}>
                      <span>Chưa có lớp GeoJSON riêng.</span>
                      <Link href="/map?tab=custom-layers" className={styles.btnGlass}>
                        <UploadIcon size={14} />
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
                        <div>
                          <div className={styles.dockItemTitle}>
                            <strong>{layer.name}</strong>
                            <ArrowRightIcon size={13} style={{ color: "#516d81", flex: "none" }} />
                          </div>
                          {layer.description && (
                            <p className={styles.dockItemSnippet}>{layer.description}</p>
                          )}
                        </div>

                        <div className={styles.dockItemMeta}>
                          <span>GeoJSON</span>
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
          <span>WebGIS Thị trường Việt Nam</span>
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
