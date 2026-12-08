"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  BufferZoneIcon,
  H3GridIcon,
  LineageIcon,
  UploadIcon,
  WebgisAiIcon,
} from "@/components/icons";
import styles from "./workspace-hub.module.css";

/* ============================================================================
   1. HERO 3D VISUAL SHOWCASE (Minimal Overlay, Maximum Artwork Visibility)
   ============================================================================ */

type HeroSlideId = "spatial" | "h3" | "buffer";

const HERO_SLIDES: readonly {
  id: HeroSlideId;
  tabLabel: string;
  badge: string;
  image: string;
  title: string;
  href: string;
  cta: string;
}[] = [
  {
    id: "spatial",
    tabLabel: "Địa giới & POI",
    badge: "34 Tỉnh · 3.321 Phường/Xã",
    image: "/images/showcase/hero-spatial-map.jpg",
    title: "73.800+ điểm kinh doanh trên nền địa giới 07/2025",
    href: "/map?preset=hanoi-fnb",
    cta: "Mở F&B",
  },
  {
    id: "h3",
    tabLabel: "Lưới H3",
    badge: "16 cấp phóng đại",
    image: "/images/showcase/h3-hexagon-relief.jpg",
    title: "Cực nóng thương mại theo ô lục giác đồng diện tích",
    href: "/map?preset=h3-hotspot",
    cta: "Mở lưới H3",
  },
  {
    id: "buffer",
    tabLabel: "Đa vành đai",
    badge: "500 m · 1 km · 3 km · 5 km",
    image: "/images/showcase/buffer-rings-site.jpg",
    title: "Đo dân cư, thu nhập & mật độ cạnh tranh quanh giao lộ",
    href: "/map?preset=buffer-site",
    cta: "Đo bán kính",
  },
];

export function HeroVisualShowcase() {
  const [activeId, setActiveId] = useState<HeroSlideId>("spatial");
  const slide = HERO_SLIDES.find((item) => item.id === activeId) ?? HERO_SLIDES[0]!;

  return (
    <aside className={`${styles.glassPanel} ${styles.heroVisualStage}`} aria-label="Mô hình bản đồ 3D">
      <div className={styles.visualStageBar}>
        <div className={styles.liquidSegmented} role="tablist" aria-label="Chế độ lớp bản đồ">
          {HERO_SLIDES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeId === item.id}
              className={styles.liquidSegBtn}
              onClick={() => setActiveId(item.id)}
            >
              {item.tabLabel}
            </button>
          ))}
        </div>

        <span className={styles.hudGlassChip} style={{ boxShadow: "none" }}>
          {slide.badge}
        </span>
      </div>

      <div className={styles.visualViewport}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={slide.image} alt={slide.title} className={styles.visualArtwork} />

        <div className={styles.visualHudOverlay} style={{ justifyContent: "flex-end" }}>
          <div className={styles.hudFloatingCard} style={{ padding: "0.68rem 0.85rem" }}>
            <div className={styles.hudFloatingCopy}>
              <strong>{slide.title}</strong>
            </div>

            <Link href={slide.href} className={styles.btnAccent}>
              <span>{slide.cta}</span>
              <ArrowRightIcon size={14} />
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* ============================================================================
   2. INTERACTIVE ADMIN LINEAGE SANKEY & TIME-SERIES DIAGRAM (Diagram-First)
   ============================================================================ */

export function AdminLineageFeatureStage() {
  const [mode, setMode] = useState<"lineage" | "timeseries">("lineage");

  return (
    <div className={`${styles.glassPanel} ${styles.featureSplitStage}`}>
      <div className={styles.featureStory}>
        <span className={styles.welcomeTag}>
          <LineageIcon size={14} />
          <span>Mốc chuẩn 01/07/2025</span>
        </span>

        <h3>Phả hệ địa giới &amp; Chuỗi nhân khẩu xuyên kỳ</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "0.5rem",
          }}
        >
          <div
            style={{
              padding: "0.65rem 0.75rem",
              borderRadius: "0.85rem",
              background: "rgba(255,255,255,0.8)",
              border: "1px solid rgba(255,255,255,0.9)",
            }}
          >
            <strong style={{ display: "block", fontSize: "1.05rem", color: "#0f2536" }}>63 → 34</strong>
            <small style={{ fontSize: "0.7rem", color: "#516d81" }}>Tỉnh / Thành phố</small>
          </div>

          <div
            style={{
              padding: "0.65rem 0.75rem",
              borderRadius: "0.85rem",
              background: "rgba(255,255,255,0.8)",
              border: "1px solid rgba(255,255,255,0.9)",
            }}
          >
            <strong style={{ display: "block", fontSize: "1.05rem", color: "#066d56" }}>3.321</strong>
            <small style={{ fontSize: "0.7rem", color: "#516d81" }}>Phường / Xã hiện hành</small>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.2rem" }}>
          <Link href="/map?preset=admin-lineage" className={styles.btnAccent}>
            <span>Đối chiếu trên bản đồ</span>
            <ArrowRightIcon size={14} />
          </Link>
          <Link href="/map?tab=admin" className={styles.btnGlass}>
            <span>Xếp hạng địa bàn</span>
          </Link>
        </div>
      </div>

      <div className={styles.diagramCanvasBox}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.75rem",
          }}
        >
          <strong style={{ fontSize: "0.8rem", color: "#0f2536" }}>
            {mode === "lineage" ? "Ánh xạ sáp nhập 2 chiều" : "Chuỗi dân số & thu nhập 2020 - 2025"}
          </strong>

          <div className={styles.liquidSegmented} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "lineage"}
              className={styles.liquidSegBtn}
              onClick={() => setMode("lineage")}
            >
              Sơ đồ phả hệ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "timeseries"}
              className={styles.liquidSegBtn}
              onClick={() => setMode("timeseries")}
            >
              Đồ thị xuyên kỳ
            </button>
          </div>
        </div>

        {mode === "lineage" ? (
          <svg
            viewBox="0 0 560 236"
            style={{ width: "100%", height: "auto", display: "block" }}
            role="img"
            aria-label="Sơ đồ sáp nhập 63 tỉnh thành sang 34 tỉnh thành và 3.321 phường xã"
          >
            <defs>
              <linearGradient id="sankeyFlowA" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.34" />
                <stop offset="50%" stopColor="#08876a" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#08876a" stopOpacity="0.22" />
              </linearGradient>
              <linearGradient id="sankeyLine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2563a8" />
                <stop offset="100%" stopColor="#08876a" />
              </linearGradient>
            </defs>

            <rect x="0" y="0" width="560" height="236" rx="14" fill="#f5f9fc" />

            <path d="M 156 44 C 215 44, 222 108, 256 108 L 256 125 C 222 125, 215 98, 156 98 Z" fill="url(#sankeyFlowA)" />
            <path d="M 156 130 C 215 130, 222 115, 256 115 L 256 133 C 222 133, 215 194, 156 194 Z" fill="url(#sankeyFlowA)" />
            <path d="M 326 106 C 365 106, 370 64, 396 64 L 396 106 C 370 106, 365 122, 326 122 Z" fill="url(#sankeyFlowA)" />
            <path d="M 326 120 C 365 120, 370 142, 396 142 L 396 188 C 370 188, 365 136, 326 136 Z" fill="url(#sankeyFlowA)" />

            <path d="M 156 54 C 215 54, 220 116, 256 116" stroke="url(#sankeyLine)" strokeWidth="2" fill="none" />
            <path d="M 156 106 C 210 106, 220 118, 256 118" stroke="url(#sankeyLine)" strokeWidth="2" fill="none" />
            <path d="M 156 156 C 210 156, 220 120, 256 120" stroke="url(#sankeyLine)" strokeWidth="2" fill="none" />
            <path d="M 156 202 C 215 202, 220 123, 256 123" stroke="url(#sankeyLine)" strokeWidth="2" fill="none" />

            <path d="M 326 115 C 362 115, 368 82, 396 82" stroke="#08876a" strokeWidth="2.2" fill="none" />
            <path d="M 326 123 C 362 123, 368 166, 396 166" stroke="#08876a" strokeWidth="2.2" fill="none" />

            <text x="18" y="23" fill="#516d81" fontSize="10" fontWeight="700">TRƯỚC 07/2025</text>

            <rect x="18" y="34" width="138" height="36" rx="8" fill="#ffffff" stroke="#cbd5e1" />
            <text x="30" y="56" fill="#0f2536" fontSize="11.5" fontWeight="700">63 Tỉnh / Thành phố</text>

            <rect x="18" y="84" width="138" height="36" rx="8" fill="#ffffff" stroke="#cbd5e1" />
            <text x="30" y="106" fill="#0f2536" fontSize="11.5" fontWeight="700">Cấp Quận / Huyện</text>

            <rect x="18" y="134" width="138" height="36" rx="8" fill="#ffffff" stroke="#cbd5e1" />
            <text x="30" y="156" fill="#0f2536" fontSize="11.5" fontWeight="700">Phường / Xã cũ</text>

            <rect x="18" y="184" width="138" height="36" rx="8" fill="#eaf2fb" stroke="#93c5fd" />
            <text x="30" y="206" fill="#1e4b7a" fontSize="11" fontWeight="700">Chuỗi 2020 - 2024</text>

            <line x1="291" y1="18" x2="291" y2="222" stroke="#08876a" strokeDasharray="4 4" strokeOpacity="0.45" />
            <rect x="252" y="92" width="78" height="54" rx="12" fill="#08876a" />
            <text x="291" y="114" textAnchor="middle" fill="#bbf7d0" fontSize="9" fontWeight="700">SÁP NHẬP</text>
            <text x="291" y="131" textAnchor="middle" fill="#ffffff" fontSize="12.5" fontWeight="800">01/07/2025</text>

            <text x="396" y="23" fill="#066d56" fontSize="10" fontWeight="700">HIỆN HÀNH (2 CẤP)</text>

            <rect x="396" y="46" width="146" height="66" rx="11" fill="#ffffff" stroke="#34d399" strokeWidth="1.4" />
            <text x="410" y="72" fill="#066d56" fontSize="14.5" fontWeight="800">34 Tỉnh / TP</text>
            <text x="410" y="92" fill="#516d81" fontSize="10" fontWeight="600">Tra cứu phả hệ 2 chiều</text>

            <rect x="396" y="130" width="146" height="74" rx="11" fill="#eefaf6" stroke="#08876a" strokeWidth="1.4" />
            <text x="410" y="158" fill="#066d56" fontSize="14.5" fontWeight="800">3.321 Phường / Xã</text>
            <text x="410" y="178" fill="#08876a" fontSize="10" fontWeight="600">Đồng bộ POI &amp; Dân cư</text>
          </svg>
        ) : (
          <svg
            viewBox="0 0 560 236"
            style={{ width: "100%", height: "auto", display: "block" }}
            role="img"
            aria-label="Biểu đồ chuỗi thời gian nhân khẩu học liên tục từ 2020 đến 2025"
          >
            <rect x="0" y="0" width="560" height="236" rx="14" fill="#f5f9fc" />

            {[52, 92, 132, 172].map((y) => (
              <line key={y} x1="48" y1={y} x2="528" y2={y} stroke="#e2e8f0" strokeWidth="1" />
            ))}

            <rect x="392" y="30" width="136" height="162" rx="8" fill="#08876a" fillOpacity="0.07" />
            <line x1="392" y1="26" x2="392" y2="196" stroke="#08876a" strokeWidth="1.5" strokeDasharray="4 3" />
            <rect x="352" y="16" width="80" height="18" rx="9" fill="#08876a" />
            <text x="392" y="28" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">Mốc 07/2025</text>

            <path
              d="M 72 156 L 156 140 L 240 122 L 324 106 L 408 88 L 496 66 L 496 192 L 72 192 Z"
              fill="#08876a"
              fillOpacity="0.12"
            />
            <path
              d="M 72 156 L 156 140 L 240 122 L 324 106 L 408 88 L 496 66"
              fill="none"
              stroke="#08876a"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M 72 176 L 156 165 L 240 150 L 324 133 L 408 112 L 496 90"
              fill="none"
              stroke="#2563a8"
              strokeWidth="2.2"
              strokeDasharray="5 3"
              strokeLinecap="round"
            />

            {[
              { x: 72, y1: 156, y2: 176, yr: "2020" },
              { x: 156, y1: 140, y2: 165, yr: "2021" },
              { x: 240, y1: 122, y2: 150, yr: "2022" },
              { x: 324, y1: 106, y2: 133, yr: "2023" },
              { x: 408, y1: 88, y2: 112, yr: "2024" },
              { x: 496, y1: 66, y2: 90, yr: "2025" },
            ].map((pt) => (
              <g key={pt.yr}>
                <circle cx={pt.x} cy={pt.y1} r="4.5" fill="#ffffff" stroke="#08876a" strokeWidth="2.4" />
                <circle cx={pt.x} cy={pt.y2} r="3.8" fill="#ffffff" stroke="#2563a8" strokeWidth="2" />
                <text x={pt.x} y="210" textAnchor="middle" fill="#516d81" fontSize="10.5" fontWeight="600">
                  {pt.yr}
                </text>
              </g>
            ))}

            <circle cx="64" cy="226" r="4" fill="#08876a" />
            <text x="74" y="229.5" fill="#0f2536" fontSize="10" fontWeight="600">Dân số quy đổi</text>
            <circle cx="198" cy="226" r="4" fill="#2563a8" />
            <text x="208" y="229.5" fill="#0f2536" fontSize="10" fontWeight="600">Thu nhập TB tháng</text>
          </svg>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   3. DUAL 3D MEDIA SHOWCASE (H3 Hexagon Relief + Multi-Ring Buffer Radar)
   ============================================================================ */

const BUFFER_RING_SAMPLES = [
  { radius: "500 m", pop: "18.400", income: "11,8 tr", pois: "142 POI", rPx: 14 },
  { radius: "1 km", pop: "64.900", income: "11,4 tr", pois: "486 POI", rPx: 24 },
  { radius: "3 km", pop: "382.000", income: "10,6 tr", pois: "2.940 POI", rPx: 35 },
  { radius: "5 km", pop: "845.000", income: "10,1 tr", pois: "6.710 POI", rPx: 45 },
] as const;

export function DualSpatialMediaShowcase() {
  const [ringIdx, setRingIdx] = useState(1);
  const activeRing = BUFFER_RING_SAMPLES[ringIdx] ?? BUFFER_RING_SAMPLES[1]!;

  return (
    <div className={styles.dualMediaGrid}>
      {/* Card 1: H3 Market Grid */}
      <article className={`${styles.glassPanel} ${styles.mediaFeatureCard}`}>
        <div className={styles.mediaVisualBanner}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/showcase/h3-hexagon-relief.jpg" alt="Lưới lục giác mật độ thị trường H3" />
          <div className={styles.mediaOverlayDiagram}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.71rem", fontWeight: 700, color: "#066d56" }}>
              <H3GridIcon size={14} />
              <span>Thang nhiệt H3</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "3px", marginTop: "0.28rem" }}>
              {["#dff5ee", "#76d7be", "#1fa383", "#0c745c", "#054234"].map((hexColor) => (
                <span
                  key={hexColor}
                  style={{ width: "1.4rem", height: "0.4rem", borderRadius: 999, background: hexColor }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className={styles.mediaCardBody}>
          <div>
            <h3>Lưới nhiệt lục giác H3 &amp; Điểm quan tâm</h3>
            <div className={styles.ringInteractiveBox}>
              <div className={styles.ringReadoutGrid}>
                <div className={styles.ringMetric}>
                  <small>Phân giải</small>
                  <strong>Res 6 - 10</strong>
                </div>
                <div className={styles.ringMetric}>
                  <small>Hiển thị</small>
                  <strong>Điểm · Nhiệt · H3</strong>
                </div>
                <div className={styles.ringMetric}>
                  <small>Quy mô</small>
                  <strong>73.800+ POI</strong>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <Link href="/map?preset=h3-hotspot" className={styles.btnAccent}>
              <H3GridIcon size={15} />
              <span>Mở lưới nhiệt H3</span>
            </Link>
            <Link href="/map?preset=hanoi-fnb" className={styles.btnGlass}>
              <span>Bản đồ F&amp;B</span>
            </Link>
          </div>
        </div>
      </article>

      {/* Card 2: Interactive Multi-Ring Buffer */}
      <article className={`${styles.glassPanel} ${styles.mediaFeatureCard}`}>
        <div className={styles.mediaVisualBanner}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/showcase/buffer-rings-site.jpg" alt="Đa vành đai bán kính quanh giao lộ" />
          <div className={styles.mediaOverlayDiagram} style={{ padding: "0.42rem 0.6rem" }}>
            <svg width="100" height="66" viewBox="0 0 100 66" fill="none" aria-hidden="true">
              {BUFFER_RING_SAMPLES.map((ring, idx) => (
                <circle
                  key={ring.radius}
                  cx="50"
                  cy="33"
                  r={ring.rPx * 0.66}
                  fill={idx === ringIdx ? "rgba(8, 135, 106, 0.18)" : "transparent"}
                  stroke={idx === ringIdx ? "#08876a" : "rgba(15, 44, 68, 0.24)"}
                  strokeWidth={idx === ringIdx ? "2" : "1"}
                  strokeDasharray={idx === ringIdx ? undefined : "2.5 2"}
                />
              ))}
              <circle cx="50" cy="33" r="3.5" fill="#ea580c" />
            </svg>
          </div>
        </div>

        <div className={styles.mediaCardBody}>
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <h3>Đa vành đai bán kính mặt bằng</h3>

              <div className={styles.liquidSegmented} role="tablist" aria-label="Chọn bán kính">
                {BUFFER_RING_SAMPLES.map((ring, idx) => (
                  <button
                    key={ring.radius}
                    type="button"
                    role="tab"
                    aria-selected={ringIdx === idx}
                    className={styles.liquidSegBtn}
                    style={{ height: "1.65rem", padding: "0 0.55rem", fontSize: "0.7rem" }}
                    onClick={() => setRingIdx(idx)}
                  >
                    {ring.radius}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.ringInteractiveBox}>
              <div className={styles.ringReadoutGrid}>
                <div className={styles.ringMetric}>
                  <small>Dân cư</small>
                  <strong>{activeRing.pop}</strong>
                </div>
                <div className={styles.ringMetric}>
                  <small>Thu nhập</small>
                  <strong>{activeRing.income}</strong>
                </div>
                <div className={styles.ringMetric}>
                  <small>Điểm bán</small>
                  <strong>{activeRing.pois}</strong>
                </div>
              </div>
            </div>
          </div>

          <div>
            <Link href="/map?preset=buffer-site" className={styles.btnAccent}>
              <BufferZoneIcon size={15} />
              <span>Chấm tọa độ đo bán kính</span>
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}

/* ============================================================================
   4. WEBGIS AI 4-STAGE VISUAL PIPELINE (Pure Graphics, Zero Paragraph Walls)
   ============================================================================ */

export function AiWorkflowSchematic({
  onLaunchPrompt,
}: {
  onLaunchPrompt: (prompt: string) => void;
}) {
  return (
    <div className={`${styles.glassPanel} ${styles.pipelineStage}`}>
      <div className={styles.sectionHeaderRow}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <span className={styles.welcomeTag}>
            <WebgisAiIcon size={14} />
            <span>WebGIS AI</span>
          </span>
          <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 730 }}>
            Luồng phân tích &amp; điều khiển bản đồ tự động
          </h2>
        </div>

        <button
          type="button"
          className={styles.btnAccent}
          onClick={() =>
            onLaunchPrompt("Xếp hạng 10 phường đông dân nhất tại Hà Nội kèm mật độ cơ sở ăn uống")
          }
        >
          <WebgisAiIcon size={15} />
          <span>Chạy thử trên bản đồ</span>
        </button>
      </div>

      <div className={styles.pipelineFlowGrid}>
        <div className={styles.pipelineStepCard}>
          <div className={styles.stepHead}>
            <span className={styles.stepNum}>01</span>
            <ArrowRightIcon size={14} style={{ color: "#516d81" }} />
          </div>
          <strong>Câu hỏi tiếng Việt</strong>
          <div className={styles.miniSchematicPreview}>
            <svg width="100%" height="44" viewBox="0 0 180 44" fill="none" aria-hidden="true">
              <rect x="8" y="6" width="164" height="32" rx="10" fill="#08876a" />
              <circle cx="24" cy="22" r="4" fill="#bbf7d0" />
              <rect x="35" y="16" width="96" height="4.5" rx="2.2" fill="#ffffff" />
              <rect x="35" y="24" width="64" height="4" rx="2" fill="#a7f3d0" />
            </svg>
          </div>
        </div>

        <div className={styles.pipelineStepCard}>
          <div className={styles.stepHead}>
            <span className={styles.stepNum}>02</span>
            <ArrowRightIcon size={14} style={{ color: "#516d81" }} />
          </div>
          <strong>Giao cắt đa lớp dữ liệu</strong>
          <div className={styles.miniSchematicPreview}>
            <svg width="100%" height="44" viewBox="0 0 180 44" fill="none" aria-hidden="true">
              <rect x="4" y="11" width="52" height="22" rx="6" fill="#e6f6f2" stroke="#08876a" />
              <text x="30" y="25" textAnchor="middle" fill="#066d56" fontSize="9" fontWeight="700">Địa giới</text>
              <line x1="56" y1="22" x2="64" y2="22" stroke="#08876a" strokeWidth="1.4" />
              <rect x="64" y="11" width="52" height="22" rx="6" fill="#eaf2fb" stroke="#2563a8" />
              <text x="90" y="25" textAnchor="middle" fill="#1e4b7a" fontSize="9" fontWeight="700">Dân cư</text>
              <line x1="116" y1="22" x2="124" y2="22" stroke="#08876a" strokeWidth="1.4" />
              <rect x="124" y="11" width="52" height="22" rx="6" fill="#fbeee9" stroke="#ea580c" />
              <text x="150" y="25" textAnchor="middle" fill="#b44c3a" fontSize="9" fontWeight="700">POI</text>
            </svg>
          </div>
        </div>

        <div className={styles.pipelineStepCard}>
          <div className={styles.stepHead}>
            <span className={styles.stepNum}>03</span>
            <ArrowRightIcon size={14} style={{ color: "#516d81" }} />
          </div>
          <strong>Biểu đồ &amp; Bảng xếp hạng</strong>
          <div className={styles.miniSchematicPreview}>
            <svg width="100%" height="44" viewBox="0 0 180 44" fill="none" aria-hidden="true">
              <rect x="14" y="24" width="22" height="14" rx="3" fill="#76d7be" />
              <rect x="46" y="12" width="22" height="26" rx="3" fill="#08876a" />
              <rect x="78" y="18" width="22" height="20" rx="3" fill="#13ad8a" />
              <rect x="110" y="6" width="22" height="32" rx="3" fill="#066d56" />
              <rect x="142" y="15" width="22" height="23" rx="3" fill="#34d399" />
            </svg>
          </div>
        </div>

        <div className={styles.pipelineStepCard}>
          <div className={styles.stepHead}>
            <span className={styles.stepNum}>04</span>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#08876a" }}>Tức thì</span>
          </div>
          <strong>Bay tới &amp; Khoanh vùng bản đồ</strong>
          <div className={styles.miniSchematicPreview}>
            <svg width="100%" height="44" viewBox="0 0 180 44" fill="none" aria-hidden="true">
              <circle cx="90" cy="22" r="17" fill="#08876a" fillOpacity="0.12" stroke="#08876a" strokeDasharray="3 2" />
              <circle cx="90" cy="22" r="9" fill="#08876a" fillOpacity="0.22" stroke="#08876a" />
              <circle cx="90" cy="22" r="3.5" fill="#ea580c" />
              <line x1="65" y1="22" x2="77" y2="22" stroke="#066d56" strokeWidth="1.3" />
              <line x1="103" y1="22" x2="115" y2="22" stroke="#066d56" strokeWidth="1.3" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. ISOMETRIC 3-LAYER STACK SCHEMATIC (Custom GeoJSON Overlay)
   ============================================================================ */

export function IsometricLayerStackCard() {
  return (
    <article className={`${styles.glassPanel} ${styles.layerStackCard}`}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
        <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 720 }}>
          Chồng lớp GeoJSON riêng
        </h3>

        <Link href="/map?tab=custom-layers" className={styles.btnGlassSm}>
          <UploadIcon size={13} />
          <span>Tải lớp riêng</span>
        </Link>
      </div>

      <div className={styles.diagramCanvasBox} style={{ padding: "0.75rem" }}>
        <svg
          viewBox="0 0 460 206"
          style={{ width: "100%", height: "auto", display: "block" }}
          role="img"
          aria-label="Sơ đồ 3 lớp bản đồ chồng lên nhau"
        >
          <rect x="0" y="0" width="460" height="206" rx="12" fill="#f5f9fc" />

          <polygon points="62,152 198,116 324,152 188,188" fill="#eaf2fb" stroke="#60a5fa" strokeWidth="1.5" />
          <line x1="130" y1="134" x2="256" y2="170" stroke="#93c5fd" strokeDasharray="3 3" />
          <text x="338" y="156" fill="#1e4b7a" fontSize="11" fontWeight="700">3. Địa giới &amp; Dân cư</text>

          <polygon points="62,104 198,68 324,104 188,140" fill="rgba(253, 243, 231, 0.9)" stroke="#f59e0b" strokeWidth="1.5" />
          <circle cx="188" cy="104" r="18" fill="#f59e0b" fillOpacity="0.22" />
          <circle cx="216" cy="100" r="11" fill="#ea580c" fillOpacity="0.26" />
          <text x="338" y="108" fill="#9a3412" fontSize="11" fontWeight="700">2. Lưới H3 &amp; Đối thủ</text>

          <polygon points="62,56 198,20 324,56 188,92" fill="rgba(230, 246, 242, 0.94)" stroke="#08876a" strokeWidth="1.8" />
          <line x1="168" y1="54" x2="168" y2="150" stroke="#08876a" strokeDasharray="2.5 2.5" strokeOpacity="0.65" />
          <line x1="220" y1="60" x2="220" y2="156" stroke="#08876a" strokeDasharray="2.5 2.5" strokeOpacity="0.65" />
          <circle cx="168" cy="54" r="4.5" fill="#08876a" stroke="#ffffff" strokeWidth="1.5" />
          <circle cx="220" cy="60" r="4.5" fill="#08876a" stroke="#ffffff" strokeWidth="1.5" />
          <circle cx="196" cy="44" r="4" fill="#08876a" stroke="#ffffff" strokeWidth="1.5" />
          <text x="338" y="58" fill="#066d56" fontSize="11" fontWeight="700">1. Cửa hàng của bạn</text>
        </svg>
      </div>
    </article>
  );
}
