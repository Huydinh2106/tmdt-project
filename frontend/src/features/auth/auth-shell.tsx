import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/icons";
import { Brand } from "@/components/layout/brand";
import { cn } from "@/lib/utils";
import home from "@/features/home/home.module.css";
import { signInWithGoogle } from "./actions";
import { FormAlert } from "./form-fields";
import styles from "./auth.module.css";
import { GoogleSignInButton } from "./google-sign-in-button";

const oauthErrors: Record<string, string> = {
  google: "Không thể đăng nhập bằng Google. Hãy thử lại.",
  google_cancelled: "Bạn đã hủy đăng nhập bằng Google.",
  google_expired: "Phiên đăng nhập Google đã hết hạn. Hãy bấm đăng nhập lại.",
  google_disabled: "Đăng nhập bằng Google chưa được bật. Hãy dùng mã qua email.",
  unavailable: "Không thể kết nối với dịch vụ đăng nhập lúc này. Hãy thử lại.",
};

export function oauthErrorMessage(code: string | string[] | undefined) {
  const value = Array.isArray(code) ? code[0] : code;
  return value ? oauthErrors[value] ?? oauthErrors.google : null;
}

const highlights = [
  { title: "Địa bàn & nhân khẩu học", text: "Dân số, thu nhập theo phường, xã" },
  { title: "Địa điểm & lưới nhiệt", text: "Mật độ cơ sở kinh doanh theo ô" },
  { title: "Khảo sát bán kính", text: "Ước lượng dân cư quanh một điểm" },
  { title: "Lớp riêng", text: "Nhập CSV, GeoJSON của bạn" },
];

export function AuthShell({ title, subtitle, configured, oauthError, googleLabel, footer, children }: {
  title: string;
  subtitle?: ReactNode;
  configured: boolean;
  oauthError: string | null;
  googleLabel?: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className={cn(home.page, styles.page)}>
      <div aria-hidden="true" className={home.pageGridBackdrop} />

      <header className={styles.topbar}>
        <Brand />
        <Link href="/" className={home.btnSecondary}><ArrowLeftIcon size={16} /> Về trang chủ</Link>
      </header>

      <div className={styles.main}>
        <div className={styles.intro}>
          <span className={home.heroPill}>Nền tảng Phân tích Không gian &amp; Thị trường Hà Nội</span>
          <p className={styles.introTitle}>Định vị cơ hội thị trường trên <span className={home.heroAccent}>bản đồ số Hà Nội</span></p>
          <p className={styles.introText}>Khám phá địa bàn, điểm kinh doanh và các chỉ tiêu thị trường của Hà Nội.</p>
          <ul className={styles.features}>
            {highlights.map((item) => (
              <li key={item.title} className={styles.feature}>
                <div className={styles.featureTitle}>{item.title}</div>
                <div className={styles.featureText}>{item.text}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.cardWrap}>
          <section aria-labelledby="auth-heading" className={styles.card}>
            <h1 id="auth-heading" className={styles.cardTitle}>{title}</h1>
            {subtitle && <p className={styles.cardSubtitle}>{subtitle}</p>}
            <div className={styles.cardBody}>
              {configured ? children : (
                <p role="status" className={styles.notice}>
                  Dịch vụ đăng nhập tạm thời chưa khả dụng. Bạn vẫn có thể mở bản đồ.
                </p>
              )}

              {configured && googleLabel && (
                <>
                  <div className={styles.divider}>hoặc</div>
                  {oauthError && <div className="mb-3"><FormAlert message={oauthError} /></div>}
                  <form action={signInWithGoogle}>
                    <GoogleSignInButton label={googleLabel} />
                  </form>
                </>
              )}
              {configured && <p className={styles.cardFooter}>{footer}</p>}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
