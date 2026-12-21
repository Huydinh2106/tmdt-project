import { useState } from "react";
import { assumptions, simulate, type Finance } from "@market";
import { useResearch } from "./store";
import styles from "./research.module.css";

const fields: [keyof Finance, string][] = [
  ["capital", "Vốn ban đầu (tr. đ)"],
  ["rent", "Thuê/tháng (tr. đ)"],
  ["payroll", "Lương/tháng (tr. đ)"],
  ["other", "Khác/tháng (tr. đ)"],
  ["ticket", "Giá trị đơn (đ)"],
  ["cost", "Giá vốn (%)"],
  ["orders", "Đơn/ngày"],
  ["days", "Ngày mở/tháng"],
];
const number = (v: number | string) =>
  (typeof v === "string" ? BigInt(v) : v).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

function money(value: number) {
  if (!value || Math.abs(value) >= 5000) return number(value / 1e6) + " tr. đ";
  if (Math.abs(value) < 0.01) return value < 0 ? "−(< 0,01 đ)" : "< 0,01 đ";
  return number(value) + " đ";
}

function parseField(key: keyof Finance, text: string) {
  const raw = text.trim();
  if (key === "ticket") {
    return /^(?:\d+|\d{1,3}(?:[.\s]\d{3})+)$/.test(raw) ? Number(raw.replace(/[.\s]/g, "")) : NaN;
  }
  if (key === "days" || key === "orders") return /^\d+$/.test(raw) ? Number(raw) : NaN;
  // Keep the typed separator until validation. Native number fields can discard commas.
  return /^\d+(?:[.,]\d{1,6})?$/.test(raw) ? Number(raw.replace(",", ".")) : NaN;
}

function displayField(key: keyof Finance, value: number) {
  if (!Number.isFinite(value)) return "";
  return key === "ticket" ? number(value) : String(value).replace(".", ",");
}

export function FinancePanel({ ask }: { ask?: (prompt: string) => void }) {
  const { finance, update } = useResearch();
  const [drafts, setDrafts] = useState<Partial<Record<keyof Finance, string>>>({});
  const output = simulate(finance);
  const base = output?.scenarios[1];
  return (
    <>
      <section>
        <div className={styles.row}>
          <h3>Giả định kinh doanh</h3>
          <button onClick={() => { setDrafts({}); update({ finance: assumptions }); }}>Đặt lại</button>
        </div>
        <p>Nhập chi phí theo triệu đồng, ví dụ 25,5 hoặc 25.5. Số liệu ban đầu là ví dụ.</p>
        <div className={styles.fields}>
          {fields.map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="text"
                inputMode={["ticket", "orders", "days"].includes(key) ? "numeric" : "decimal"}
                value={drafts[key] ?? displayField(key, finance[key])}
                onChange={(event) => {
                  const text = event.target.value;
                  setDrafts((prev) => ({ ...prev, [key]: text }));
                  update({ finance: { ...finance, [key]: parseField(key, text) } });
                }}
                onBlur={() => {
                  if (Number.isFinite(finance[key])) setDrafts((prev) => ({ ...prev, [key]: undefined }));
                }}
              />
            </label>
          ))}
        </div>
      </section>
      {output && base ? (
        <>
          <section>
            <div className={styles.row}>
              <h3>Điểm hòa vốn</h3>
              <strong className={styles.value}>
                {output.breakEven === null ? "Không đạt" : number(output.breakEven) + " đơn/ngày"}
              </strong>
            </div>
            <div className={styles.row}>
              Doanh thu/tháng<b>{money(base.revenue)}</b>
            </div>
            <div className={styles.row}>
              Chi phí cố định<b>{money(output.fixed)}</b>
            </div>
            <div className={styles.row}>
              Lãi trước thuế/tháng<b>{money(base.profit)}</b>
            </div>
            <div className={styles.row}>
              Hoàn vốn giản đơn<b>{base.payback === null ? "Chưa hoàn vốn" : number(base.payback) + " tháng"}</b>
            </div>
          </section>
          <section>
            <h3>Biến động lượng đơn</h3>
            <p>Lợi nhuận tháng khi lượng đơn thay đổi ±20%</p>
            {output.scenarios.map((s, i) => (
              <div key={i}>
                <div className={styles.row}>
                  <span>
                    {["Thấp", "Cơ sở", "Cao"][i]} · {number(s.daily)} đơn/ngày
                  </span>
                  <b>{money(s.profit)}</b>
                </div>
                <div className={styles.track}>
                  <div
                    style={{
                      width:
                        (Math.abs(s.profit) / Math.max(1, ...output.scenarios.map((v) => Math.abs(v.profit)))) *
                          100 +
                        "%",
                      background: s.profit < 0 ? "var(--gis-danger)" : undefined,
                    }}
                  />
                </div>
              </div>
            ))}
            <p>
              Chưa tính thuế, khấu hao hay lãi vay. Kết quả phụ thuộc vào giả định, không phải dự báo từ bản đồ.
            </p>
            {ask && (
              <button
                className={styles.primary}
                onClick={() =>
                  ask(
                    `Phân tích rủi ro hòa vốn nếu tiền thuê tăng 20%. Vốn đầu tư ${finance.capital} triệu đồng. Mỗi tháng thuê ${finance.rent} triệu, lương ${finance.payroll} triệu, chi khác ${finance.other} triệu. Mở ${finance.days} ngày/tháng, ${finance.orders} đơn/ngày, ${finance.ticket} đồng/đơn, giá vốn ${finance.cost}% doanh thu.`,
                  )
                }
              >
                Hỏi AI về hòa vốn
              </button>
            )}
          </section>
        </>
      ) : (
        <p role="alert">
          Điền đủ số không âm, tối đa 100 triệu mỗi ô và 6 chữ số thập phân. Giá đơn là số đồng nguyên dương, ví dụ 45.000. Giá vốn tối đa 100%, số đơn nguyên và số ngày từ 1 đến 31.
        </p>
      )}
    </>
  );
}
