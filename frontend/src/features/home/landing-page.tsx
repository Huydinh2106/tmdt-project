"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AdminBoundaryIcon,
  ArrowRightIcon,
  BufferZoneIcon,
  DemographicsIcon,
  H3GridIcon,
  InfoIcon,
  LineageIcon,
  LoginIcon,
  MapViewIcon,
  PoiMarkerIcon,
  TrendingUpIcon,
  WebgisAiIcon,
} from "@/components/icons";
import { AppLogo } from "@/components/layout/app-logo";
import styles from "./home.module.css";

type PreviewTabId = "lineage" | "h3" | "ai";

const PREVIEW_TABS: readonly { id: PreviewTabId; label: string }[] = [
  { id: "lineage", label: "Địa giới 07/2025" },
  { id: "h3", label: "Lưới nhiệt & POI" },
  { id: "ai", label: "WebGIS AI" },
];

const HEX_CELLS = [
  { x: 42, y: 38, color: "#054234", count: "248" },
  { x: 84, y: 38, color: "#0c745c", count: "112" },
  { x: 126, y: 38, color: "#1fa383", count: "54" },
  { x: 168, y: 38, color: "#76d7be", count: "18" },
  { x: 63, y: 74, color: "#0c745c", count: "136" },
  { x: 105, y: 74, color: "#054234", count: "294" },
  { x: 147, y: 74, color: "#1fa383", count: "67" },
  { x: 189, y: 74, color: "#dff5ee", count: "4" },
  { x: 84, y: 110, color: "#1fa383", count: "49" },
  { x: 126, y: 110, color: "#0c745c", count: "95" },
  { x: 168, y: 110, color: "#76d7be", count: "22" },
] as const;

function hexPoints(cx: number, cy: number, r = 21): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(" ");
}

export function LandingPage({
  mapEnabled,
  configured,
}: {
  mapEnabled: boolean;
  configured: boolean;
}) {
  const [previewTab, setPreviewTab] = useState<PreviewTabId>("lineage");

  return (
    <div className={styles.page}>
      <div className={styles.pageGridBackdrop} aria-hidden="true" />

      <header className={styles.topbarWrap}>
        <div className={`${styles.container} ${styles.topbar}`}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark}>
              <AppLogo size={24} tone="brand" />
            </span>
            <span className={styles.brandText}>
              <strong>WebGIS</strong>
              <small>Thị trường Việt Nam</small>
            </span>
          </Link>

          <nav className={styles.navLinks} aria-label="Điều hướng giới thiệu">
            <a href="#nang-luc" className={styles.navLink}>
              Năng lực
            </a>
            <a href="#du-lieu" className={styles.navLink}>
              Dữ liệu &amp; Địa giới
            </a>
            <a href="#ung-dung" className={styles.navLink}>
              Ứng dụng
            </a>
          </nav>

          <div className={styles.navActions}>
            <Link href="/map" className={styles.btnGhost}>
              <MapViewIcon size={16} />
              <span>Mở bản đồ</span>
            </Link>
            <Link href="/login" className={styles.btnSecondary}>
              <span>Đăng nhập</span>
            </Link>
            <Link href="/register" className={styles.btnPrimary}>
              <span>Bắt đầu ngay</span>
            </Link>
          </div>
        </div>
      </header>

      <main className={styles.container}>
        {(!configured || !mapEnabled) && (
          <div className={styles.infoBanner} style={{ marginTop: "1rem" }} role="status">
            <InfoIcon size={16} />
            <span>
              {!configured
                ? "Hệ thống dữ liệu phân tích đang ở chế độ ngoại tuyến. Bạn vẫn có thể mở trước không gian bản đồ nền."
                : "Bản đồ nền hiện ở chế độ mô phỏng. Đăng nhập để sử dụng đầy đủ các công cụ tra cứu địa bàn và dữ liệu thị trường."}
            </span>
          </div>
        )}

        <section className={styles.hero} aria-labelledby="landing-hero-title">
          <div>
            <span className={styles.heroPill}>
              <AdminBoundaryIcon size={14} />
              <span>Nền tảng Phân tích Không gian &amp; Thị trường Việt Nam</span>
            </span>

            <h1 id="landing-hero-title" className={styles.heroTitle}>
              Định vị cơ hội thị trường trên{" "}
              <span className={styles.heroAccent}>bản đồ số Việt Nam</span>
            </h1>

            <p className={styles.heroDesc}>
              Trả lời trọn vẹn bốn câu hỏi cốt lõi khi khảo sát địa bàn: khu vực thuộc đơn vị hành chính nào qua các thời kỳ,
              quy mô dân số và thu nhập ra sao, mật độ cơ sở kinh doanh tập trung ở đâu và đâu là vùng trống tiềm năng.
            </p>

            <div className={styles.heroCtas}>
              <Link href="/login" className={`${styles.btnPrimary} ${styles.btnLg}`}>
                <LoginIcon size={17} />
                <span>Đăng nhập phân tích dữ liệu</span>
              </Link>
              <Link href="/map" className={`${styles.btnSecondary} ${styles.btnLg}`}>
                <MapViewIcon size={17} />
                <span>Trải nghiệm bản đồ trực tuyến</span>
              </Link>
            </div>

            <div className={styles.heroStats}>
              <div className={styles.heroStatCard}>
                <strong>34 Tỉnh/TP · 3.321 Phường/Xã</strong>
                <span>Địa giới hiệu lực hiện hành sau 01/07/2025</span>
              </div>
              <div className={styles.heroStatCard}>
                <strong>63 Tỉnh/TP lịch sử</strong>
                <span>Đối chiếu biến động trước sáp nhập 07/2025</span>
              </div>
              <div className={styles.heroStatCard}>
                <strong>73.800+ Điểm kinh doanh</strong>
                <span>Chuẩn hóa phân nhóm và mật độ theo địa bàn</span>
              </div>
              <div className={styles.heroStatCard}>
                <strong>Lưới nhiệt 16 cấp</strong>
                <span>Phóng từ quy mô vùng tới từng cụm tuyến phố</span>
              </div>
            </div>
          </div>

          <aside className={styles.previewShell} aria-label="Xem trước tính năng nền tảng">
            <div className={styles.previewHeader}>
              <div className={styles.previewTabs} role="tablist" aria-label="Chế độ xem trước">
                {PREVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={previewTab === tab.id}
                    className={styles.previewTab}
                    onClick={() => setPreviewTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <Link href="/map" className={styles.inlineLink}>
                <span>Mở toàn cảnh</span>
                <ArrowRightIcon size={14} />
              </Link>
            </div>

            <div className={styles.previewBody}>
              {previewTab === "lineage" && (
                <>
                  <div className={styles.previewVisualBox}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#2563a8" }}>
                        Dòng thời gian địa giới hành chính
                      </span>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          padding: "0.18rem 0.55rem",
                          borderRadius: 9999,
                          background: "#eaf2fb",
                          color: "#2563a8",
                          fontWeight: 600,
                        }}
                      >
                        Mốc 01/07/2025
                      </span>
                    </div>

                    <div
                      style={{
                        marginTop: "0.9rem",
                        display: "grid",
                        gridTemplateColumns: "1fr auto 1fr",
                        gap: "0.65rem",
                        alignItems: "center",
                      }}
                    >
                      <div style={{ padding: "0.75rem", borderRadius: "0.8rem", background: "#f5f8fb", border: "1px solid rgba(15,46,72,0.08)" }}>
                        <small style={{ color: "#49667b", fontSize: "0.72rem" }}>Trước sáp nhập</small>
                        <strong style={{ display: "block", marginTop: "0.15rem", fontSize: "0.95rem" }}>63 Tỉnh / TP</strong>
                        <span style={{ fontSize: "0.73rem", color: "#49667b" }}>Giai đoạn 2020 – 06/2025</span>
                      </div>

                      <div style={{ color: "#08876a", fontWeight: 700, fontSize: "1rem" }} aria-hidden="true">
                        →
                      </div>

                      <div style={{ padding: "0.75rem", borderRadius: "0.8rem", background: "#eef8f5", border: "1px solid rgba(8,135,106,0.22)" }}>
                        <small style={{ color: "#066d56", fontSize: "0.72rem" }}>Hiện hành</small>
                        <strong style={{ display: "block", marginTop: "0.15rem", fontSize: "0.95rem", color: "#066d56" }}>
                          34 Tỉnh · 3.321 Xã
                        </strong>
                        <span style={{ fontSize: "0.73rem", color: "#08876a" }}>Nối chuỗi lịch sử 1-1</span>
                      </div>
                    </div>
                  </div>

                  <div className={styles.previewKpiRow}>
                    <div className={styles.previewKpi}>
                      <small>Ánh xạ chuyển tiếp</small>
                      <strong>63 tuyến</strong>
                    </div>
                    <div className={styles.previewKpi}>
                      <small>Chuỗi nhân khẩu</small>
                      <strong>2020 – 2025</strong>
                    </div>
                    <div className={styles.previewKpi}>
                      <small>So sánh song song</small>
                      <strong>Tối đa 4 địa bàn</strong>
                    </div>
                  </div>

                  <div className={styles.previewFooterRow}>
                    <span>Tự động gắn đúng phiên bản địa bàn theo ngày tham chiếu đã chọn.</span>
                  </div>
                </>
              )}

              {previewTab === "h3" && (
                <>
                  <div className={styles.previewVisualBox} style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: "0.85rem", alignItems: "center" }}>
                    <svg viewBox="0 0 230 148" style={{ width: "100%", height: "auto" }} role="img" aria-label="Minh họa lưới nhiệt lục giác">
                      <rect x="0" y="0" width="230" height="148" rx="12" fill="#f3f8fb" />
                      {HEX_CELLS.map((cell) => (
                        <g key={`${cell.x}-${cell.y}`}>
                          <polygon
                            points={hexPoints(cell.x, cell.y)}
                            fill={cell.color}
                            stroke="#ffffff"
                            strokeWidth="1.8"
                          />
                          <text
                            x={cell.x}
                            y={cell.y + 3.5}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="700"
                            fill={cell.color === "#dff5ee" || cell.color === "#76d7be" ? "#0f2536" : "#ffffff"}
                          >
                            {cell.count}
                          </text>
                        </g>
                      ))}
                    </svg>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#066d56" }}>
                        Cơ cấu điểm kinh doanh
                      </span>
                      {[
                        { label: "Quán cà phê", pct: "84%" },
                        { label: "Nhà hàng", pct: "68%" },
                        { label: "Quán ăn bình dân", pct: "56%" },
                        { label: "Trà sữa & đồ uống", pct: "41%" },
                      ].map((row) => (
                        <div key={row.label} style={{ fontSize: "0.73rem" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.18rem", color: "#355064" }}>
                            <span>{row.label}</span>
                            <strong>{row.pct}</strong>
                          </div>
                          <div style={{ height: 5, borderRadius: 9999, background: "#eaf1f6" }}>
                            <div style={{ width: row.pct, height: "100%", borderRadius: 9999, background: "#08876a" }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={styles.previewKpiRow}>
                    <div className={styles.previewKpi}>
                      <small>Phân giải thích ứng</small>
                      <strong>16 cấp</strong>
                    </div>
                    <div className={styles.previewKpi}>
                      <small>Chế độ quan sát</small>
                      <strong>Điểm &amp; Nhiệt</strong>
                    </div>
                    <div className={styles.previewKpi}>
                      <small>Khảo sát vùng đệm</small>
                      <strong>0.5 – 5 km</strong>
                    </div>
                  </div>

                  <div className={styles.previewFooterRow}>
                    <span>Phân biệt rõ ô có giá trị 0 với vùng chưa có dữ liệu quan sát.</span>
                  </div>
                </>
              )}

              {previewTab === "ai" && (
                <>
                  <div className={styles.previewVisualBox} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <div
                      style={{
                        alignSelf: "flex-end",
                        maxWidth: "88%",
                        padding: "0.58rem 0.85rem",
                        borderRadius: "0.95rem 0.95rem 0.25rem 0.95rem",
                        background: "#08876a",
                        color: "#ffffff",
                        fontSize: "0.8rem",
                        fontWeight: 500,
                      }}
                    >
                      Tìm phường đông dân, thu nhập cao nhưng ít quán cà phê tại Hà Nội và phóng tới điểm nổi bật nhất.
                    </div>

                    <div
                      style={{
                        padding: "0.75rem 0.85rem",
                        borderRadius: "0.95rem",
                        background: "#f4f9fc",
                        border: "1px solid rgba(15, 46, 72, 0.08)",
                        fontSize: "0.79rem",
                        lineHeight: 1.55,
                        color: "#0f2536",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#066d56", fontWeight: 700, marginBottom: "0.35rem" }}>
                        <WebgisAiIcon size={14} />
                        <span>Phân tích hoàn tất · Tự động đồng bộ bản đồ</span>
                      </div>
                      <div>
                        Đã xếp hạng 126 phường/xã theo quy mô dân số, thu nhập ước lượng và mật độ quán cà phê trên 10.000 dân,
                        kèm biểu đồ đối chiếu và khoanh vùng bán kính khảo sát trực tiếp.
                      </div>
                    </div>
                  </div>

                  <div className={styles.previewKpiRow}>
                    <div className={styles.previewKpi}>
                      <small>Hỏi đáp tiếng Việt</small>
                      <strong>Tự nhiên</strong>
                    </div>
                    <div className={styles.previewKpi}>
                      <small>Điều khiển bản đồ</small>
                      <strong>Tức thì</strong>
                    </div>
                    <div className={styles.previewKpi}>
                      <small>Lưu trữ hội thoại</small>
                      <strong>Đa phiên</strong>
                    </div>
                  </div>

                  <div className={styles.previewFooterRow}>
                    <span>Mỗi nhận định đều gắn nguồn thời kỳ rõ ràng và tương tác trực tiếp trên bản đồ.</span>
                  </div>
                </>
              )}
            </div>
          </aside>
        </section>

        <section id="nang-luc" className={styles.section} aria-labelledby="capabilities-heading">
          <div className={styles.sectionHead}>
            <span className={styles.sectionEyebrow}>Bốn trụ cột phân tích</span>
            <h2 id="capabilities-heading" className={styles.sectionTitle}>
              Từ dữ liệu địa lý chuẩn hóa đến quyết định mặt bằng thực tế
            </h2>
            <p className={styles.sectionSub}>
              Mọi lớp dữ liệu, chỉ tiêu kinh tế - xã hội và trợ lý thông minh cùng vận hành trên một không gian làm việc thống nhất.
            </p>
          </div>

          <div className={styles.bentoGrid}>
            <article className={styles.featureCard}>
              <span className={`${styles.featureIconWrap} ${styles.toneBlue}`}>
                <LineageIcon size={19} />
              </span>
              <h3>Địa giới hành chính &amp; Lịch sử biến động 07/2025</h3>
              <p>
                Chuyển đổi tức thì giữa ranh giới trước và sau sáp nhập, tra cứu tiền thân - kế thừa của từng đơn vị hành chính và
                tự động điều chỉnh cấp hiển thị từ Tỉnh/TP tới Phường/Xã.
              </p>
            </article>

            <article className={styles.featureCard}>
              <span className={`${styles.featureIconWrap} ${styles.toneAmber}`}>
                <DemographicsIcon size={19} />
              </span>
              <h3>Nhân khẩu học, Thu nhập &amp; So sánh song song</h3>
              <p>
                Theo dõi chuỗi biến động dân số, số hộ gia đình và thu nhập bình quân tháng theo từng kỳ quan sát, kèm chế độ đối
                chiếu 2 đến 4 địa bàn cạnh nhau và xuất bảng tổng hợp.
              </p>
            </article>

            <article className={styles.featureCard}>
              <span className={`${styles.featureIconWrap} ${styles.toneCoral}`}>
                <H3GridIcon size={19} />
              </span>
              <h3>Điểm kinh doanh, Lưới lục giác H3 &amp; Khảo sát bán kính</h3>
              <p>
                Lọc nhanh hàng chục nghìn điểm quan tâm theo nhóm ngành, bật bản đồ nhiệt hoặc lưới lục giác đa cấp, kết hợp khoanh
                vùng đa vành đai bán kính để đo mật độ thị trường tại chỗ.
              </p>
            </article>

            <article className={styles.featureCard}>
              <span className={`${styles.featureIconWrap} ${styles.toneTeal}`}>
                <WebgisAiIcon size={19} />
              </span>
              <h3>Trợ lý WebGIS AI hiểu ngữ cảnh bản đồ</h3>
              <p>
                Đặt câu hỏi tự nhiên để tìm vùng trắng cơ hội, tóm tắt số liệu trong vùng bán kính, dựng bảng biểu tương tác và bay
                thẳng tới vị trí cần khảo sát chỉ bằng một câu lệnh.
              </p>
            </article>
          </div>
        </section>

        <section id="du-lieu" className={styles.section} aria-labelledby="usecase-heading">
          <div id="ung-dung" />
          <div className={styles.sectionHead}>
            <span className={styles.sectionEyebrow}>Ứng dụng thực tế</span>
            <h2 id="usecase-heading" className={styles.sectionTitle}>
              Phục vụ trực tiếp cho từng bài toán thị trường
            </h2>
          </div>

          <div className={styles.useCaseGrid}>
            <article className={styles.useCaseCard}>
              <div>
                <span className={`${styles.featureIconWrap} ${styles.toneCoral}`} style={{ marginBottom: "0.75rem" }}>
                  <PoiMarkerIcon size={18} />
                </span>
                <h3>Mở rộng điểm bán &amp; Chuỗi F&amp;B</h3>
                <p>
                  Xác định phường đông dân, thu nhập cao nhưng mật độ đối thủ thấp; kiểm tra độ phủ quanh từng ngã tư bằng vòng bán kính.
                </p>
              </div>
              <Link href="/map?preset=hanoi-fnb" className={styles.inlineLink}>
                <span>Xem thử bản đồ F&amp;B</span>
                <ArrowRightIcon size={14} />
              </Link>
            </article>

            <article className={styles.useCaseCard}>
              <div>
                <span className={`${styles.featureIconWrap} ${styles.toneAmber}`} style={{ marginBottom: "0.75rem" }}>
                  <TrendingUpIcon size={18} />
                </span>
                <h3>Nghiên cứu địa bàn &amp; Sức mua</h3>
                <p>
                  Theo dõi xu hướng dân số giai đoạn 2020–2025, đối chiếu ranh giới trước và sau sáp nhập mà không bị đứt gãy số liệu.
                </p>
              </div>
              <Link href="/map?preset=admin-lineage" className={styles.inlineLink}>
                <span>Đối chiếu địa giới</span>
                <ArrowRightIcon size={14} />
              </Link>
            </article>

            <article className={styles.useCaseCard}>
              <div>
                <span className={`${styles.featureIconWrap} ${styles.toneTeal}`} style={{ marginBottom: "0.75rem" }}>
                  <BufferZoneIcon size={18} />
                </span>
                <h3>Quản lý lớp dữ liệu riêng bảo mật</h3>
                <p>
                  Tải lên danh sách cửa hàng hoặc ranh giới khảo sát cá nhân ở dạng GeoJSON, bật chồng lớp và quản lý riêng theo tài khoản.
                </p>
              </div>
              <Link href="/login" className={styles.inlineLink}>
                <span>Đăng nhập để sử dụng</span>
                <ArrowRightIcon size={14} />
              </Link>
            </article>
          </div>
        </section>

        <section className={styles.ctaBanner} aria-label="Bắt đầu sử dụng">
          <div>
            <h2>Sẵn sàng khảo sát thị trường trên bản đồ?</h2>
            <p>Đăng nhập để mở khóa toàn bộ dữ liệu nhân khẩu học, điểm kinh doanh, lớp riêng và WebGIS AI.</p>
          </div>
          <div className={styles.ctaBannerActions}>
            <Link href="/login" className={styles.btnLight}>
              <LoginIcon size={16} />
              <span>Đăng nhập ngay</span>
            </Link>
            <Link href="/map" className={styles.btnLightOutline}>
              <MapViewIcon size={16} />
              <span>Xem bản đồ nền</span>
            </Link>
          </div>
        </section>

        <footer className={styles.footer}>
          <span>WebGIS Thị trường Việt Nam · Không gian phân tích dữ liệu địa lý và thị trường</span>
          <div className={styles.footerLinks}>
            <Link href="/map">Bản đồ trực tuyến</Link>
            <Link href="/login">Đăng nhập</Link>
            <Link href="/register">Đăng ký tài khoản</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
