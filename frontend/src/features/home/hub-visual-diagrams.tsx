"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRightIcon, ArrowUpIcon, WebgisAiIcon } from "@/components/icons";
import styles from "./workspace-hub.module.css";

const numberFmt = new Intl.NumberFormat("vi-VN");

/* ============================================================================
   1. HERO 3D VISUAL SHOWCASE (Full-Bleed Architectural Maquette)
   ============================================================================ */

type HeroSlideId = "spatial" | "h3" | "buffer";

const HERO_SLIDES: readonly {
  id: HeroSlideId;
  tabLabel: string;
  tag: string;
  image: string;
  caption: string;
  href: string;
  cta: string;
}[] = [
  {
    id: "spatial",
    tabLabel: "Địa giới & POI",
    tag: "07/2025",
    image: "/images/showcase/hero-spatial-map.jpg",
    caption: "Địa giới 2 cấp & điểm kinh doanh",
    href: "/map?preset=hanoi-fnb",
    cta: "Mở F&B",
  },
  {
    id: "h3",
    tabLabel: "Lưới H3",
    tag: "H3 · 16 cấp",
    image: "/images/showcase/h3-hexagon-relief.jpg",
    caption: "Cực nóng thương mại lục giác H3",
    href: "/map?preset=h3-hotspot",
    cta: "Mở lưới H3",
  },
  {
    id: "buffer",
    tabLabel: "Đa vành đai",
    tag: "0.5 – 5 km",
    image: "/images/showcase/buffer-rings-site.jpg",
    caption: "Phân tích đa vành đai mặt bằng",
    href: "/map?preset=buffer-site",
    cta: "Đo bán kính",
  },
];

export function HeroVisualShowcase() {
  const [activeId, setActiveId] = useState<HeroSlideId>("spatial");
  const slide = HERO_SLIDES.find((item) => item.id === activeId) ?? HERO_SLIDES[0]!;

  return (
    <aside className={styles.heroVisualStage} aria-label="Bản đồ 3D">
      <div className={styles.stageSlides}>
        {HERO_SLIDES.map((item) => (
          <div key={item.id} className={styles.stageSlide} data-active={activeId === item.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt={item.caption} />
          </div>
        ))}
      </div>
      <div className={styles.stageVignette} aria-hidden="true" />

      <div className={styles.stageTopBar}>
        <div className={`${styles.segmented} ${styles.segmentedGlass}`} role="tablist" aria-label="Chế độ lớp bản đồ">
          {HERO_SLIDES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeId === item.id}
              className={styles.segBtn}
              onClick={() => setActiveId(item.id)}
            >
              {item.tabLabel}
            </button>
          ))}
        </div>

        <span className={styles.stageTag}>
          <span className={styles.pulseDot} aria-hidden="true" />
          <span>{slide.tag}</span>
        </span>
      </div>

      <div className={styles.stageBottomBar}>
        <span className={styles.stageCaption}>{slide.caption}</span>
        <Link href={slide.href} className={`${styles.btnPrimary} ${styles.btnPrimarySm}`}>
          <span>{slide.cta}</span>
          <ArrowRightIcon size={13} />
        </Link>
      </div>
    </aside>
  );
}

/* ============================================================================
   2. INTERACTIVE ADMIN LINEAGE SANKEY & CROSS-PERIOD DIAGRAM
   ============================================================================ */

const TIME_POINTS = [
  { x: 62, y: 146, yr: "2020", tip: "2020 · Quy đổi từ 63 Tỉnh/TP" },
  { x: 150, y: 130, yr: "2021", tip: "2021 · Chuỗi dân số & thu nhập" },
  { x: 238, y: 105, yr: "2022", tip: "2022 · Chuỗi dân số & thu nhập" },
  { x: 326, y: 84, yr: "2023", tip: "2023 · Chuỗi dân số & thu nhập" },
  { x: 414, y: 65, yr: "2024", tip: "2024 · Trước mốc sáp nhập" },
  { x: 502, y: 46, yr: "2025", tip: "07/2025 · Chuẩn hóa 34 Tỉnh · 3.321 Phường/Xã" },
] as const;

export function AdminLineageFeatureStage() {
  const [mode, setMode] = useState<"lineage" | "timeseries">("lineage");
  const [tooltip, setTooltip] = useState<string | null>(null);

  return (
    <div className={`${styles.surfaceCard} ${styles.lineageCard}`}>
      <div className={styles.lineageInfo}>
        <div>
          <span className={styles.eyebrow}>Mốc 01/07/2025</span>
          <h2 className={styles.sectionH2}>Phả hệ địa giới 2 cấp</h2>
        </div>

        <div className={styles.lineageStats}>
          <div className={styles.lineageStat}>
            <strong className={styles.tabular}>63 → 34</strong>
            <span>Tỉnh / Thành phố</span>
          </div>
          <div className={styles.lineageStat}>
            <strong className={`${styles.tabular} ${styles.lineageStatEmerald}`}>3.321</strong>
            <span>Phường / Xã</span>
          </div>
        </div>

        <div>
          <Link href="/map?preset=admin-lineage" className={styles.btnPrimary}>
            <span>Đối chiếu bản đồ</span>
            <ArrowRightIcon size={14} />
          </Link>
        </div>
      </div>

      <div className={styles.lineageStage}>
        <div className={styles.lineageStageBar}>
          <span className={styles.lineageStageLabel}>
            {mode === "lineage" ? "Ánh xạ sáp nhập 2 chiều" : "Dân số & thu nhập 2020–2025"}
          </span>

          <div className={styles.segmented} role="tablist" aria-label="Chế độ sơ đồ địa giới">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "lineage"}
              className={styles.segBtn}
              onClick={() => {
                setMode("lineage");
                setTooltip(null);
              }}
            >
              Phả hệ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "timeseries"}
              className={styles.segBtn}
              onClick={() => {
                setMode("timeseries");
                setTooltip(null);
              }}
            >
              Xuyên kỳ
            </button>
          </div>
        </div>

        <div className={styles.diagramFrame}>
          {tooltip && <div className={styles.chartTooltip}>{tooltip}</div>}

          {mode === "lineage" ? (
            <svg
              viewBox="0 0 560 212"
              className={`${styles.diagramSvg} ${styles.sankeySvg}`}
              fill="none"
              role="img"
              aria-label="Sơ đồ ánh xạ 63 tỉnh sang 34 tỉnh và 3.321 phường xã"
            >
              <defs>
                <linearGradient id="hubFlowEmerald" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#64748b" stopOpacity="0.14" />
                  <stop offset="50%" stopColor="#067a5f" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#0c9b79" stopOpacity="0.18" />
                </linearGradient>
                <linearGradient id="hubStrokeEmerald" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="100%" stopColor="#067a5f" />
                </linearGradient>
              </defs>

              <g
                className={styles.sankeyFlow}
                onMouseEnter={() => setTooltip("63 Tỉnh/TP → 34 Tỉnh/TP hiện hành")}
                onMouseLeave={() => setTooltip(null)}
              >
                <path d="M 146 28 C 204 28, 214 96, 246 96 L 246 108 C 214 108, 204 50, 146 50 Z" fill="url(#hubFlowEmerald)" />
                <path d="M 146 39 C 204 39, 212 102, 246 102" stroke="url(#hubStrokeEmerald)" strokeWidth="1.8" />
              </g>

              <g
                className={styles.sankeyFlow}
                onMouseEnter={() => setTooltip("Bỏ cấp Quận/Huyện · hợp nhất trực tiếp về cấp Xã")}
                onMouseLeave={() => setTooltip(null)}
              >
                <path d="M 146 76 C 202 76, 214 100, 246 100 L 246 112 C 214 112, 202 96, 146 96 Z" fill="url(#hubFlowEmerald)" />
                <path d="M 146 86 C 202 86, 212 106, 246 106" stroke="url(#hubStrokeEmerald)" strokeWidth="1.8" />
              </g>

              <g
                className={styles.sankeyFlow}
                onMouseEnter={() => setTooltip("Phường/Xã cũ ánh xạ sang 3.321 đơn vị mới")}
                onMouseLeave={() => setTooltip(null)}
              >
                <path d="M 146 124 C 202 124, 214 106, 246 106 L 246 118 C 214 118, 202 144, 146 144 Z" fill="url(#hubFlowEmerald)" />
                <path d="M 146 134 C 202 134, 212 112, 246 112" stroke="url(#hubStrokeEmerald)" strokeWidth="1.8" />
              </g>

              <g
                className={styles.sankeyFlow}
                onMouseEnter={() => setTooltip("Quy đổi liên tục chuỗi dân cư 2020–2024")}
                onMouseLeave={() => setTooltip(null)}
              >
                <path d="M 146 180 C 204 180, 212 116, 246 116" stroke="#2563a8" strokeWidth="1.8" strokeDasharray="4 3" />
              </g>

              <g
                className={styles.sankeyFlow}
                onMouseEnter={() => setTooltip("34 Tỉnh/TP · Tra cứu 2 chiều")}
                onMouseLeave={() => setTooltip(null)}
              >
                <path d="M 322 98 C 354 98, 362 50, 392 50 L 392 84 C 362 84, 354 110, 322 110 Z" fill="url(#hubFlowEmerald)" />
                <path d="M 322 104 C 354 104, 362 67, 392 67" stroke="#067a5f" strokeWidth="2" />
              </g>

              <g
                className={styles.sankeyFlow}
                onMouseEnter={() => setTooltip("3.321 Phường/Xã · Đồng bộ POI & Dân cư")}
                onMouseLeave={() => setTooltip(null)}
              >
                <path d="M 322 108 C 354 108, 362 130, 392 130 L 392 168 C 362 168, 354 122, 322 122 Z" fill="url(#hubFlowEmerald)" />
                <path d="M 322 115 C 354 115, 362 149, 392 149" stroke="#067a5f" strokeWidth="2" />
              </g>

              <rect x="14" y="21" width="132" height="36" rx="10" fill="#ffffff" stroke="#d5e0e8" />
              <text x="28" y="43" fill="#0b1b28" fontSize="11.5" fontWeight="650">63 Tỉnh / TP</text>

              <rect x="14" y="68" width="132" height="36" rx="10" fill="#ffffff" stroke="#d5e0e8" />
              <text x="28" y="90" fill="#0b1b28" fontSize="11.5" fontWeight="650">Quận / Huyện</text>

              <rect x="14" y="115" width="132" height="36" rx="10" fill="#ffffff" stroke="#d5e0e8" />
              <text x="28" y="137" fill="#0b1b28" fontSize="11.5" fontWeight="650">Phường / Xã cũ</text>

              <rect x="14" y="162" width="132" height="34" rx="10" fill="#eef5fc" stroke="#bfdbfe" />
              <text x="28" y="183" fill="#1e4b7a" fontSize="11" fontWeight="650">2020–2024</text>

              <line x1="284" y1="12" x2="284" y2="200" stroke="#067a5f" strokeDasharray="3 4" strokeOpacity="0.35" />
              <rect x="244" y="84" width="80" height="44" rx="12" fill="#0b1b28" />
              <text x="284" y="110" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">07/2025</text>

              <rect x="392" y="34" width="154" height="64" rx="13" fill="#ffffff" stroke="#0c9b79" strokeWidth="1.4" />
              <text x="408" y="62" fill="#067a5f" fontSize="14.5" fontWeight="750">34 Tỉnh / TP</text>
              <text x="408" y="81" fill="#6a7f91" fontSize="10.5" fontWeight="550">Tra cứu 2 chiều</text>

              <rect x="392" y="116" width="154" height="66" rx="13" fill="#ecf9f4" stroke="#067a5f" strokeWidth="1.4" />
              <text x="408" y="145" fill="#045e49" fontSize="14.5" fontWeight="750">3.321 Phường/Xã</text>
              <text x="408" y="164" fill="#067a5f" fontSize="10.5" fontWeight="600">POI &amp; Dân cư</text>
            </svg>
          ) : (
            <svg
              viewBox="0 0 560 212"
              className={styles.diagramSvg}
              fill="none"
              role="img"
              aria-label="Biểu đồ chuỗi thời gian nhân khẩu học liên tục từ 2020 đến 2025"
            >
              <defs>
                <linearGradient id="hubAreaGreen" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#067a5f" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#067a5f" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[44, 88, 132, 176].map((y) => (
                <line key={y} x1="40" y1={y} x2="526" y2={y} stroke="#e4ecf1" />
              ))}

              <rect x="406" y="20" width="120" height="156" rx="8" fill="#067a5f" fillOpacity="0.06" />
              <line x1="406" y1="18" x2="406" y2="176" stroke="#067a5f" strokeWidth="1.4" strokeDasharray="4 3" />
              <text x="414" y="34" fill="#067a5f" fontSize="10" fontWeight="700">07/2025</text>

              <path
                d="M 62 146 C 122 135, 186 116, 246 102 C 306 88, 362 72, 502 46 L 502 176 L 62 176 Z"
                fill="url(#hubAreaGreen)"
              />
              <path
                d="M 62 146 C 122 135, 186 116, 246 102 C 306 88, 362 72, 502 46"
                stroke="#067a5f"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M 62 164 C 122 154, 186 142, 246 126 C 306 110, 362 96, 502 74"
                stroke="#2563a8"
                strokeWidth="2"
                strokeDasharray="5 3"
                strokeLinecap="round"
              />

              {TIME_POINTS.map((pt, idx) => (
                <g key={pt.yr}>
                  <circle
                    className={styles.chartDot}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === TIME_POINTS.length - 1 ? 5 : 4.5}
                    fill={idx === TIME_POINTS.length - 1 ? "#067a5f" : "#ffffff"}
                    stroke={idx === TIME_POINTS.length - 1 ? "#ffffff" : "#067a5f"}
                    strokeWidth={idx === TIME_POINTS.length - 1 ? 2 : 2.4}
                    onMouseEnter={() => setTooltip(pt.tip)}
                    onMouseLeave={() => setTooltip(null)}
                  />
                  <text
                    x={pt.x}
                    y="196"
                    textAnchor="middle"
                    fill={idx === TIME_POINTS.length - 1 ? "#067a5f" : "#6a7f91"}
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {pt.yr}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. DUAL 3D SPATIAL LENS SHOWCASE (Multi-Ring Buffer + H3 Hexagon Relief)
   ============================================================================ */

const BUFFER_RING_SAMPLES = [
  { radius: "500 m", pop: "18.400", income: "11,8 tr", pois: "142", rx: 40, ry: 27 },
  { radius: "1 km", pop: "64.900", income: "11,4 tr", pois: "486", rx: 76, ry: 50 },
  { radius: "3 km", pop: "382.000", income: "10,6 tr", pois: "2.940", rx: 112, ry: 74 },
  { radius: "5 km", pop: "845.000", income: "10,1 tr", pois: "6.710", rx: 146, ry: 96 },
] as const;

const H3_LEVELS = [
  { label: "Res 6", area: "36,1 km²", scope: "Vùng / Tỉnh", scale: 1 },
  { label: "Res 8", area: "0,74 km²", scope: "Phường / Xã", scale: 1.06 },
  { label: "Res 10", area: "0,015 km²", scope: "Mặt bằng", scale: 1.14 },
] as const;

const H3_RAMP_COLORS = ["#d9f3eb", "#74d6bc", "#189e7e", "#066b53", "#043e30"] as const;

export function DualSpatialMediaShowcase() {
  const [ringIdx, setRingIdx] = useState(1);
  const [h3Idx, setH3Idx] = useState(1);

  const activeRing = BUFFER_RING_SAMPLES[ringIdx] ?? BUFFER_RING_SAMPLES[1]!;
  const activeH3 = H3_LEVELS[h3Idx] ?? H3_LEVELS[1]!;

  return (
    <div className={styles.lensGrid}>
      {/* Card 1: Multi-Ring Buffer */}
      <article className={`${styles.surfaceCard} ${styles.lensCard}`}>
        <div className={styles.lensMedia}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/showcase/buffer-rings-site.jpg" alt="Đa vành đai bán kính mặt bằng" />

          <div className={styles.lensTopCtrl}>
            <div className={`${styles.segmented} ${styles.segmentedGlass}`} role="tablist" aria-label="Chọn bán kính">
              {BUFFER_RING_SAMPLES.map((ring, idx) => (
                <button
                  key={ring.radius}
                  type="button"
                  role="tab"
                  aria-selected={ringIdx === idx}
                  className={styles.segBtn}
                  onClick={() => setRingIdx(idx)}
                >
                  {ring.radius}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.bufferRingOverlay} aria-hidden="true">
            <svg className={styles.bufferRingSvg} width="320" height="220" viewBox="0 0 320 220" fill="none">
              <ellipse
                cx="160"
                cy="112"
                rx={activeRing.rx}
                ry={activeRing.ry}
                fill="rgba(6, 122, 95, 0.13)"
                stroke="#067a5f"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
            </svg>
          </div>
        </div>

        <div className={styles.lensBody}>
          <div className={styles.lensHead}>
            <h3>Đa vành đai mặt bằng</h3>
            <Link
              href="/map?preset=buffer-site"
              className={styles.btnIconCircle}
              aria-label="Chấm tọa độ đo bán kính"
            >
              <ArrowRightIcon size={15} />
            </Link>
          </div>

          <div className={styles.lensMetrics}>
            <div className={styles.lensMetric}>
              <strong className={styles.tabular}>{activeRing.pop}</strong>
              <small>Dân cư</small>
            </div>
            <div className={styles.lensMetric}>
              <strong className={styles.tabular}>{activeRing.income}</strong>
              <small>Thu nhập TB</small>
            </div>
            <div className={styles.lensMetric}>
              <strong className={styles.tabular}>{activeRing.pois}</strong>
              <small>Điểm bán</small>
            </div>
          </div>
        </div>
      </article>

      {/* Card 2: H3 Hexagon Relief */}
      <article className={`${styles.surfaceCard} ${styles.lensCard}`}>
        <div className={styles.lensMedia}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/showcase/h3-hexagon-relief.jpg"
            alt="Lưới nhiệt lục giác H3"
            style={{ transform: `scale(${activeH3.scale})` }}
          />

          <div className={styles.lensTopCtrl}>
            <div className={`${styles.segmented} ${styles.segmentedGlass}`} role="tablist" aria-label="Cấp phân giải H3">
              {H3_LEVELS.map((level, idx) => (
                <button
                  key={level.label}
                  type="button"
                  role="tab"
                  aria-selected={h3Idx === idx}
                  className={styles.segBtn}
                  onClick={() => setH3Idx(idx)}
                >
                  {level.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.h3ScalePill}>
            <span>Mật độ</span>
            <span className={styles.h3Ramp} aria-hidden="true">
              {H3_RAMP_COLORS.map((hex) => (
                <span key={hex} style={{ background: hex }} />
              ))}
            </span>
          </div>
        </div>

        <div className={styles.lensBody}>
          <div className={styles.lensHead}>
            <h3>Lưới nhiệt lục giác H3</h3>
            <Link href="/map?preset=h3-hotspot" className={styles.btnIconCircle} aria-label="Mở lưới nhiệt H3">
              <ArrowRightIcon size={15} />
            </Link>
          </div>

          <div className={styles.lensMetrics}>
            <div className={styles.lensMetric}>
              <strong className={styles.mono}>{activeH3.area}</strong>
              <small>Diện tích ô</small>
            </div>
            <div className={styles.lensMetric}>
              <strong>{activeH3.scope}</strong>
              <small>Phạm vi</small>
            </div>
            <div className={styles.lensMetric}>
              <strong className={styles.tabular}>16 cấp</strong>
              <small>Phóng đại</small>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

/* ============================================================================
   4. WEBGIS AI DARK INTERACTIVE STUDIO
   ============================================================================ */

type AiScenario = {
  id: string;
  label: string;
  tag: string;
  prompt: string;
  coord: string;
  pin: { x: number; y: number };
  rows: readonly { name: string; metric: string; pct: number }[];
};

export function AiWorkflowSchematic({
  onLaunchPrompt,
  poiCategories,
}: {
  onLaunchPrompt: (prompt: string) => void;
  poiCategories?: readonly { category: string; count: number }[];
}) {
  const [activeIdx, setActiveIdx] = useState(0);

  const scenarios = useMemo<readonly AiScenario[]>(() => {
    const topCategories = (poiCategories ?? []).slice(0, 3);
    const maxCat = Math.max(topCategories[0]?.count ?? 1, 1);

    const fnbRows =
      topCategories.length > 0
        ? topCategories.map((cat) => ({
            name: cat.category,
            metric: `${numberFmt.format(cat.count)} POI`,
            pct: Math.max(18, Math.round((cat.count / maxCat) * 96)),
          }))
        : [
            { name: "Quán ăn & nhà hàng", metric: "Lớp POI", pct: 94 },
            { name: "Quán cà phê", metric: "Lớp POI", pct: 76 },
            { name: "Đồ uống & bánh", metric: "Lớp POI", pct: 58 },
          ];

    return [
      {
        id: "coffee-gap",
        label: "Vùng trống cà phê Hà Nội",
        tag: "POI × Dân cư",
        prompt: "Tìm phường đông dân, thu nhập cao nhưng ít quán cà phê tại Hà Nội",
        coord: "21.0285°N · 105.8542°E",
        pin: { x: 104, y: 68 },
        rows: [
          { name: "Quy mô dân số", metric: "Cấp Phường/Xã", pct: 92 },
          { name: "Thu nhập bình quân", metric: "Chuỗi 2020–2025", pct: 84 },
          { name: "Mật độ quán cà phê", metric: "Giao cắt POI", pct: 74 },
        ],
      },
      {
        id: "fnb-rank",
        label: "So sánh F&B nội thành",
        tag: "Xếp hạng",
        prompt: "So sánh quy mô dân số và mật độ F&B các phường trung tâm Hà Nội",
        coord: "21.0338°N · 105.8141°E",
        pin: { x: 186, y: 76 },
        rows: fnbRows,
      },
      {
        id: "lineage",
        label: "Biến động sáp nhập 07/2025",
        tag: "Phả hệ",
        prompt: "Tổng quan biến động sáp nhập các tỉnh thành từ mốc 07/2025",
        coord: "16.0544°N · 108.2022°E",
        pin: { x: 128, y: 136 },
        rows: [
          { name: "34 Tỉnh / Thành phố", metric: "Từ 63 tỉnh cũ", pct: 100 },
          { name: "3.321 Phường / Xã", metric: "Mô hình 2 cấp", pct: 88 },
          { name: "Chuỗi 2020–2025", metric: "Quy đổi đồng bộ", pct: 80 },
        ],
      },
    ];
  }, [poiCategories]);

  const current = scenarios[activeIdx] ?? scenarios[0]!;

  return (
    <div className={styles.aiStage}>
      <div className={styles.aiStageLeft}>
        <div className={styles.aiStageBrand}>
          <WebgisAiIcon size={30} />
          <h2>WebGIS AI</h2>
        </div>

        <div className={styles.aiScenarios} role="tablist" aria-label="Kịch bản phân tích WebGIS AI">
          {scenarios.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeIdx === idx}
              data-active={activeIdx === idx}
              className={styles.scenarioBtn}
              onClick={() => setActiveIdx(idx)}
            >
              <span>{item.label}</span>
              <span className={styles.scenarioTag}>{item.tag}</span>
            </button>
          ))}
        </div>

        <div>
          <button type="button" className={styles.btnPrimary} onClick={() => onLaunchPrompt(current.prompt)}>
            <span>Chạy trên bản đồ</span>
            <ArrowRightIcon size={14} />
          </button>
        </div>
      </div>

      <div className={styles.aiConsole}>
        <div className={styles.consoleQuery}>
          <span className={styles.pulseDot} aria-hidden="true" />
          <span>{current.prompt}</span>
        </div>

        <div className={styles.consoleGrid}>
          <div className={styles.consoleResults}>
            {current.rows.map((row, idx) => (
              <div key={row.name} className={styles.consoleResultRow}>
                <div className={styles.consoleResultTop}>
                  <span className={styles.consoleResultName}>
                    <span className={styles.rankNum}>0{idx + 1}</span>
                    {row.name}
                  </span>
                  <span className={styles.consoleResultMetric}>{row.metric}</span>
                </div>
                <div className={styles.consoleBarBg} aria-hidden="true">
                  <div className={styles.consoleBarFill} style={{ width: `${row.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className={styles.consoleMap} aria-hidden="true">
            <svg viewBox="0 0 280 190" fill="none">
              <defs>
                <radialGradient id="hubHotspotGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#14b890" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#14b890" stopOpacity="0" />
                </radialGradient>
              </defs>
              <path
                d="M0 42 L280 58 M0 112 L280 96 M0 156 L280 166 M66 0 L48 190 M152 0 L166 190 M228 0 L214 190"
                stroke="#ffffff"
                strokeOpacity="0.06"
                strokeWidth="1"
              />
              <polygon
                points="48,38 134,26 154,92 64,108"
                fill="#0c9b79"
                fillOpacity="0.22"
                stroke="#34d399"
                strokeWidth="1.4"
              />
              <polygon
                points="142,32 232,44 218,124 156,96"
                fill="#2563a8"
                fillOpacity="0.16"
                stroke="#60a5fa"
                strokeOpacity="0.55"
                strokeWidth="1.2"
              />
              <polygon
                points="66,112 156,98 184,162 84,172"
                fill="#0c9b79"
                fillOpacity="0.12"
                stroke="#34d399"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />

              <circle cx={current.pin.x} cy={current.pin.y} r="44" fill="url(#hubHotspotGlow)" />
              <circle
                cx={current.pin.x}
                cy={current.pin.y}
                r="19"
                stroke="#5eead4"
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />
              <circle cx={current.pin.x} cy={current.pin.y} r="4.5" fill="#e85d2a" stroke="#ffffff" strokeWidth="1.6" />
              <circle cx="186" cy="76" r="3.5" fill="#34d399" />
              <circle cx="128" cy="136" r="3.5" fill="#34d399" />
            </svg>
            <span className={styles.consoleMapPill}>{current.coord}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. INTERACTIVE ISOMETRIC 3-LAYER STACK (Custom GeoJSON Overlay)
   ============================================================================ */

const ISO_LAYERS = [
  { id: 0, label: "Cửa hàng của bạn", idx: "01", color: "#067a5f" },
  { id: 1, label: "Lưới H3 & Đối thủ", idx: "02", color: "#e85d2a" },
  { id: 2, label: "Địa giới & Dân cư", idx: "03", color: "#3b82f6" },
] as const;

export function IsometricLayerStackCard() {
  const [activeLayer, setActiveLayer] = useState(0);

  return (
    <article className={`${styles.surfaceCard} ${styles.panelPad}`}>
      <div className={styles.panelHead}>
        <h3 className={styles.panelTitle}>Chồng lớp GeoJSON</h3>
        <Link href="/map?tab=custom-layers" className={styles.btnGhost}>
          <span>Tải tệp</span>
          <ArrowUpIcon size={12} />
        </Link>
      </div>

      <div className={styles.isoWrap}>
        <div className={styles.isoCanvas}>
          <svg
            viewBox="0 0 360 170"
            className={styles.diagramSvg}
            fill="none"
            role="img"
            aria-label="Sơ đồ 3 lớp bản đồ chồng lên nhau"
          >
            <g
              className={styles.isoPlate}
              data-lifted={activeLayer === 2}
              onMouseEnter={() => setActiveLayer(2)}
              onClick={() => setActiveLayer(2)}
            >
              <polygon points="46,126 180,90 314,126 180,162" fill="#edf4fc" stroke="#60a5fa" strokeWidth="1.4" />
              <line x1="113" y1="108" x2="247" y2="144" stroke="#93c5fd" strokeDasharray="3 3" />
            </g>

            <g
              className={styles.isoPlate}
              data-lifted={activeLayer === 1}
              onMouseEnter={() => setActiveLayer(1)}
              onClick={() => setActiveLayer(1)}
            >
              <polygon
                points="46,88 180,52 314,88 180,124"
                fill="rgba(255, 245, 235, 0.94)"
                stroke="#f59e0b"
                strokeWidth="1.4"
              />
              <circle cx="170" cy="88" r="16" fill="#f59e0b" fillOpacity="0.2" />
              <circle cx="204" cy="84" r="10" fill="#e85d2a" fillOpacity="0.24" />
            </g>

            <g
              className={styles.isoPlate}
              data-lifted={activeLayer === 0}
              onMouseEnter={() => setActiveLayer(0)}
              onClick={() => setActiveLayer(0)}
            >
              <polygon
                points="46,50 180,14 314,50 180,86"
                fill="rgba(232, 248, 242, 0.96)"
                stroke="#067a5f"
                strokeWidth="1.8"
              />
              <line
                x1="154"
                y1="48"
                x2="154"
                y2="124"
                stroke="#067a5f"
                strokeDasharray="2.5 2.5"
                strokeOpacity="0.45"
              />
              <line
                x1="210"
                y1="54"
                x2="210"
                y2="130"
                stroke="#067a5f"
                strokeDasharray="2.5 2.5"
                strokeOpacity="0.45"
              />
              <circle cx="154" cy="48" r="4.5" fill="#067a5f" stroke="#ffffff" strokeWidth="1.6" />
              <circle cx="210" cy="54" r="4.5" fill="#067a5f" stroke="#ffffff" strokeWidth="1.6" />
              <circle cx="184" cy="36" r="4" fill="#e85d2a" stroke="#ffffff" strokeWidth="1.5" />
            </g>
          </svg>
        </div>

        <div className={styles.isoLegend}>
          {ISO_LAYERS.map((layer) => (
            <button
              key={layer.id}
              type="button"
              className={styles.isoLegendItem}
              data-active={activeLayer === layer.id}
              onMouseEnter={() => setActiveLayer(layer.id)}
              onClick={() => setActiveLayer(layer.id)}
            >
              <span className={styles.isoLegendLeft}>
                <span className={styles.poiDot} style={{ backgroundColor: layer.color }} aria-hidden="true" />
                <span>{layer.label}</span>
              </span>
              <span className={styles.isoIdx}>{layer.idx}</span>
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
