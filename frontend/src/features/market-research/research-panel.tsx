"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { criteria, profiles, research, sectors, validWeights, type Point } from "@market";
import { WebgisAiIcon } from "@/components/icons";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useScenarioList } from "@/features/site-scenarios/use-site-scenarios";
import { useMapStore } from "@/stores/map-store";
import { FinancePanel } from "./finance-panel";
import { makeOverlay } from "./overlay";
import { fetchMarket, fetchOutlets, fetchWards, sessionExpired, wardAt } from "./repository";
import { cancelPick, useResearch } from "./store";
import styles from "./research.module.css";

const labels = { score: "Phù hợp", gap: "Thiếu cung", similar: "Tương đồng" };
function formatSupply(value: number) {
  if (value !== 0 && Math.abs(value) < 0.05) return value > 0 ? "< 0,1" : "−(< 0,1)";
  return fmt(value);
}

const fmt = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const coords = ([x, y]: Point) => y.toFixed(4) + ", " + x.toFixed(4);
const numberInput = (value: number) => (Number.isFinite(value) ? value : "");
const queryOptions = {
  staleTime: 15 * 60_000,
  retry: (attempt: number, error: unknown) => attempt < 1 && !sessionExpired(error),
};

export function ResearchPanel({
  userId,
  configured,
  onNavigateTab,
  onShowMap,
}: FeaturePanelProps & { onShowMap: () => void }) {
  const { search, configure, picking, draft, financialView, update } = useResearch();
  const { mode, sector, weights, polygon, reference, minPopulation, maxSupply } = search;
  const authenticated = Boolean(userId && configured);
  const enabled = authenticated && !financialView;
  const { data, isPending, isError, isPaused, error, refetch } = useQuery({
    queryKey: ["market-grid", userId],
    queryFn: ({ signal }) => fetchMarket(signal),
    enabled,
    ...queryOptions,
  });
  const wards = useQuery({
    queryKey: ["market-wards", userId],
    queryFn: ({ signal }) => fetchWards(signal),
    enabled,
    ...queryOptions,
  });
  const outlets = useQuery({
    queryKey: ["polygon-outlets", userId, sector, polygon],
    queryFn: ({ signal }) => fetchOutlets(polygon, sector, signal),
    enabled: enabled && polygon.length >= 3,
    ...queryOptions,
  });
  const saved = useScenarioList(userId, enabled);
  const focusPoint = useMapStore((s) => s.focusPoint);
  const focusBounds = useMapStore((s) => s.focusBounds);
  const bufferZone = useMapStore((s) => s.bufferZone);
  const mapReady = useMapStore((s) => s.viewport !== null);
  const expired = sessionExpired(error) || sessionExpired(wards.error) || sessionExpired(saved.error) ||
    (polygon.length > 0 && sessionExpired(outlets.error));
  const invalid = !validWeights(weights, mode)
    ? "Tăng ít nhất một trọng số."
    : !Number.isInteger(minPopulation) ||
        minPopulation < 0 ||
        (maxSupply !== null && (!Number.isInteger(maxSupply) || maxSupply < 0))
      ? "Nhập ngưỡng bằng số nguyên không âm."
      : "";
  const result = useMemo(() => (data && !invalid && !expired && !isError ? research(data, search) : null),
    [data, search, invalid, expired, isError]);
  const top = useMemo(() => result?.candidates.slice(0, 5) ?? [], [result]);
  const origin = result?.origin;
  const pointWard = reference && wardAt(wards.data, reference);
  const incomeWard = origin && wardAt(wards.data, origin.cell.center);
  const sum = weights.reduce((s, w) => s + w, 0);
  const drawing = picking === "polygon";
  useEffect(() => {
    update({
      overlay: enabled
        ? makeOverlay(
            top.map((r) => r.cell.center),
            reference,
            drawing ? draft : polygon,
            drawing,
            origin?.cell.ring,
          )
        : null,
    });
    return () => update({ overlay: null });
  }, [enabled, top, reference, drawing, draft, polygon, origin, update]);

  function choose(point: Point) {
    cancelPick();
    configure({ reference: point });
    focusPoint(point, 14);
    onShowMap();
  }
  function start(kind: "point" | "polygon") {
    if (!mapReady) return;
    update({ picking: kind, draft: [] });
    onShowMap();
  }
  function changeView(financialView: boolean) {
    cancelPick();
    update({ financialView });
  }
  function ask(prompt: string) {
    useMapStore.getState().setAiPendingPrompt(prompt);
    onNavigateTab("ai");
  }
  function fit() {
    const points = top.map((r) => r.cell.center);
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    focusBounds(
      [Math.min(...xs) - 0.003, Math.min(...ys) - 0.003, Math.max(...xs) + 0.003, Math.max(...ys) + 0.003],
      { maxZoom: 14 },
    );
    onShowMap();
  }
  return (
    <div className={styles.panel}>
      <div className={styles.tabs}>
        {["Vị trí", "Tài chính"].map((label, i) => (
          <button
            type="button"
            key={label}
            aria-pressed={financialView === !!i}
            onClick={() => changeView(!!i)}
          >
            {label}
          </button>
        ))}
      </div>
      {financialView ? (
        <FinancePanel ask={authenticated ? ask : undefined} />
      ) : !authenticated ? (
        <section>
          <h3>Phân tích vị trí</h3>
          <p>
            {configured
              ? "Đăng nhập để chấm điểm và tìm khu vực phù hợp tại Hà Nội."
              : "Chưa kết nối dữ liệu thị trường."}
          </p>
          {configured && <a href="/login">Đăng nhập</a>}
          <button onClick={() => changeView(true)}>Thử tính điểm hòa vốn</button>
        </section>
      ) : expired ? (
        <section role="alert">
          <p>Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.</p>
          <a href="/login">Đăng nhập lại</a>
        </section>
      ) : (
        <>
          <section>
            <label>
              Ngành kinh doanh
              <select
                value={sector}
                onChange={(e) => {
                  const next = sectors.find((s) => s === e.target.value);
                  if (next) configure({ sector: next, weights: profiles[next].weights });
                }}
              >
                {sectors.map((key) => (
                  <option key={key} value={key}>
                    {profiles[key].name}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.tabs}>
              {(["score", "gap", "similar"] as const).map((key) => (
                <button key={key} aria-pressed={mode === key} onClick={() => configure({ mode: key })}>
                  {labels[key]}
                </button>
              ))}
            </div>
            <p>
              {mode === "gap"
                ? "Xếp theo chênh lệch dương giữa nguồn cung tham chiếu và số cơ sở cùng ngành đã ghi nhận."
                : mode === "similar"
                  ? "Chọn vị trí mẫu để tìm các ô có đặc điểm tương tự, loại trừ chính ô mẫu."
                  : "Chấm điểm từng ô theo đặc điểm dân cư, cạnh tranh và tiện ích lân cận."}
            </p>
            <details>
              <summary>Tiêu chí và bộ lọc</summary>
              <div className={styles.fields}>
                <label>
                  Dân số tối thiểu
                  <input
                    type="number"
                    min={0}
                    value={numberInput(minPopulation)}
                    onChange={(e) => configure({ minPopulation: e.target.valueAsNumber })}
                  />
                </label>
                <label>
                  Cơ sở tối đa
                  <input
                    type="number"
                    min={0}
                    placeholder="Không giới hạn"
                    value={maxSupply ?? ""}
                    onChange={(e) =>
                      configure({ maxSupply: e.target.value === "" ? null : e.target.valueAsNumber })
                    }
                  />
                </label>
              </div>
              <p>Trọng số cho điểm phù hợp và tương đồng. Hệ thống quy đổi tổng về 100%.</p>
              {criteria.map((name, i) => (
                <label key={name} className={styles.slider}>
                  {name}
                  <input
                    type="range"
                    aria-label={name}
                    value={weights[i]}
                    min={0}
                    max={100}
                    onChange={(e) =>
                      configure({ weights: weights.map((w, k) => (k === i ? e.target.valueAsNumber : w)) })
                    }
                  />
                  <b>{sum ? Math.round((weights[i]! / sum) * 100) : 0}%</b>
                </label>
              ))}
              <button
                onClick={() => configure({ weights: profiles[sector].weights, minPopulation: 0, maxSupply: null })}
              >
                Khôi phục mẫu ngành
              </button>
            </details>
            <div className={styles.fields}>
              <button disabled={!mapReady} aria-pressed={picking === "point"} onClick={() => start("point")}>
                Chọn điểm
              </button>
              <button disabled={!mapReady} aria-pressed={drawing} onClick={() => start("polygon")}>
                {polygon.length ? "Vẽ lại vùng" : "Vẽ vùng"}
              </button>
            </div>
            {picking && (
              <p role="status">
                {drawing
                  ? "Chạm lần lượt các đỉnh rồi chọn Hoàn tất trên bản đồ."
                  : "Chạm vào bản đồ để chấm điểm."}
              </p>
            )}
            {polygon.length > 0 && (
              <div className={styles.row}>
                <b>Vùng {polygon.length} đỉnh</b>
                <button
                  onClick={() => {
                    cancelPick();
                    configure({ polygon: [] });
                  }}
                >
                  Bỏ vùng
                </button>
              </div>
            )}
            {bufferZone && (
              <button onClick={() => choose([bufferZone.lng, bufferZone.lat])}>Dùng tâm khảo sát bán kính</button>
            )}
            {saved.isError || saved.isPaused ? (
              <div role="alert">
                <p>Không tải được danh sách mặt bằng đã lưu.</p>
                <button disabled={saved.isFetching} onClick={() => void saved.refetch()}>Thử lại</button>
              </div>
            ) : !!saved.data?.length && (
              <label>
                Mặt bằng đã lưu
                <select
                  value=""
                  onChange={(e) => {
                    const site = saved.data?.find((s) => s.id === e.target.value);
                    if (site) choose(site.center);
                  }}
                >
                  <option value="">Chọn mặt bằng</option>
                  {saved.data.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
          {(isPaused || wards.isPaused || (polygon.length > 0 && outlets.isPaused)) && (
            <p role="status">Mất kết nối mạng. Dữ liệu sẽ tự tải lại khi có mạng.</p>
          )}
          {wards.isError && (
            <section role="alert">
              Không tải được tên phường, xã.
              <button disabled={wards.isFetching} onClick={() => void wards.refetch()}>Thử lại địa giới</button>
            </section>
          )}
          {polygon.length > 0 && (
            <section>
              <h3>{profiles[sector].name} trong đường biên</h3>
              {outlets.isPaused ? null : outlets.isPending ? (
                <p role="status">Đang đếm địa điểm…</p>
              ) : outlets.isError ? (
                <button onClick={() => void outlets.refetch()}>Thử tải lại địa điểm</button>
              ) : !outlets.data ? (
                <p>Vùng có quá nhiều điểm để đếm theo đường biên. Hãy thu nhỏ vùng hoặc xem thống kê theo ô.</p>
              ) : (
                <>
                  <b>{fmt(outlets.data.total)} địa điểm ghi nhận</b>
                  {outlets.data.categories.map(([name, count]) => (
                    <div className={styles.row} key={name}>
                      {name}
                      <b>{fmt(count)}</b>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      ask(
                        `Phân tích các địa điểm ngành ${profiles[sector].name} trong đường biên đã vẽ. Đối chiếu số điểm với thống kê theo ô và nêu giới hạn dữ liệu.`,
                      )
                    }
                  >
                    Hỏi AI về vùng đã vẽ
                  </button>
                </>
              )}
            </section>
          )}
          {invalid ? (
            <p role="alert">{invalid}</p>
          ) : isPaused && !data ? null : isPending ? (
            <p role="status">Đang tổng hợp các ô thị trường…</p>
          ) : isError ? (
            <section role="alert">
              Không tải đủ dữ liệu thị trường.<button onClick={() => void refetch()}>Thử lại</button>
            </section>
          ) : !data?.cells.length || !result ? (
            <p>Chưa có dữ liệu cho Hà Nội.</p>
          ) : (
            <>
              {reference && (
                <section>
                  <div className={styles.row}>
                    <h3>{pointWard ?? "Vị trí mẫu"}</h3>
                    <button onClick={() => configure({ reference: null })}>Bỏ điểm</button>
                  </div>
                  <p>{coords(reference)}{result.refCell ? " · Ô chứa điểm đã chọn" : ""}</p>
                  {origin ? (
                    <>
                      {origin.score !== null && <div className={styles.row}>
                        <b>Điểm phù hợp</b>
                        <strong className={styles.value}>{fmt(origin.score)}/100</strong>
                      </div>}
                      <p>
                        {fmt(origin.population)} dân · {fmt(origin.income / 1e6)} tr. đ/người/tháng ·{" "}
                        {origin.count} cơ sở cùng ngành
                      </p>
                      {incomeWard && incomeWard !== pointWard && (
                        <p>Thu nhập tính theo tâm ô thuộc {incomeWard}.</p>
                      )}
                      {criteria.map((name, i) => (
                        <div key={name} className={styles.slider}>
                          {name}
                          <div className={styles.track}>
                            <div style={{ width: origin.factors[i] + "%" }} />
                          </div>
                          <b>{Math.round(origin.factors[i]!)}</b>
                        </div>
                      ))}
                      <p>
                        {origin.cell.supply.anchor} tiện ích · {origin.related} cơ sở bổ trợ
                      </p>
                      {origin.expected !== null && (
                        <p>
                          Cung tham chiếu {formatSupply(origin.expected)} cơ sở · Chênh lệch {formatSupply(origin.gap!)}
                        </p>
                      )}
                      {!!result.sectorGaps.length && (
                        <details>
                          <summary>So sánh cung theo ngành</summary>
                          <p>
                            Số cơ sở ghi nhận / tham chiếu, xếp theo tỷ lệ thiếu cung giảm dần. Chọn một ngành để
                            áp dụng mẫu.
                          </p>
                          {result.sectorGaps.map((g) => (
                            <div className={styles.row} key={g.sector}>
                              <button
                                aria-pressed={sector === g.sector}
                                onClick={() =>
                                  configure({ sector: g.sector, weights: profiles[g.sector].weights })
                                }
                              >
                                {profiles[g.sector].name}
                              </button>
                              <b>
                                {fmt(g.observed)} / {formatSupply(g.expected)}
                              </b>
                            </div>
                          ))}
                          <button
                            onClick={() =>
                              ask(
                                "Đối chiếu thiếu cung giữa các ngành tại điểm mẫu. Đề xuất mô hình nên khảo sát trước, nêu rõ rủi ro của dữ liệu và lý do.",
                              )
                            }
                          >
                            Hỏi AI nên kinh doanh gì
                          </button>
                        </details>
                      )}
                      <div className={styles.fields}>
                        <button onClick={() => configure({ mode: "similar" })}>Tìm tương đồng</button>
                        <button onClick={() => changeView(true)}>Tính hòa vốn</button>
                      </div>
                    </>
                  ) : (
                    <p role="status">
                      {result.outsideHanoi ? "Điểm nằm ngoài địa giới Hà Nội." :
                        result.refCell ? "Ô thiếu dân số hoặc thu nhập." : "Điểm ngoài lưới Hà Nội."}
                    </p>
                  )}
                </section>
              )}
              <section>
                <div className={styles.row}>
                  <h3>{polygon.length ? "Vùng đã vẽ · theo ô" : "Hà Nội"}</h3>
                  <b>{fmt(result.included)} ô</b>
                </div>
                <p>
                  {result.included === result.missing
                    ? "Chưa đủ dữ liệu để tổng hợp theo ô."
                    : `${fmt(result.population)} dân ước tính · ${fmt(result.supply)} cơ sở cùng ngành`}
                </p>
                <p>
                  {polygon.length > 0 && "Tính trọn ô có tâm trong vùng. "}
                  {result.missing > 0 && `Đã loại ${result.missing} ô thiếu số liệu. `}Kỳ lưới{" "}
                  {data.period.split("-").reverse().join("/")} · Thu nhập 07/2025
                </p>
                {top.length > 0 ? (
                  <>
                    <div className={styles.row}>
                      <h3>
                        {labels[mode]} · {fmt(result.candidates.length)} ô
                      </h3>
                      <button onClick={fit}>Xem trên bản đồ</button>
                    </div>
                    {top.map((row, i) => (
                      <div className={styles.result} key={row.cell.id}>
                        <button
                          onClick={() => {
                            focusPoint(row.cell.center, 14);
                            onShowMap();
                          }}
                        >
                          <span className={styles.rank}>{i + 1}</span>
                          <span>
                            <b>{wardAt(wards.data, row.cell.center) ?? "Khu vực " + (i + 1)}</b>
                            <small>{coords(row.cell.center)}</small>
                          </span>
                          <strong>
                            {mode === "gap"
                              ? (row.rank < 0.05 ? formatSupply(row.rank) : "+" + fmt(row.rank))
                              : fmt(row.rank) + (mode === "similar" ? "%" : "/100")}
                          </strong>
                        </button>
                        <div className={styles.row}>
                          <small>
                            {fmt(row.population)} dân · {row.count} cơ sở
                          </small>
                          <button onClick={() => choose(row.cell.center)}>Chọn mẫu</button>
                        </div>
                        {mode === "gap" && <small>Tham chiếu {formatSupply(row.expected!)} cơ sở</small>}
                      </div>
                    ))}
                    <button
                      className={styles.primary}
                      onClick={() => {
                        ask(
                          `Dùng tiêu chí nghiên cứu mặt bằng hiện tại để đề xuất tối đa 5 khu vực ngành ${profiles[sector].name} theo mức ${labels[mode].toLowerCase()}. Phân tích ưu, nhược điểm, đánh dấu trên bản đồ và nêu những gì cần khảo sát thực địa.`,
                        );
                      }}
                    >
                      <WebgisAiIcon size={16} /> Đề xuất vị trí bằng AI
                    </button>
                  </>
                ) : (
                  <p role="status">
                    {mode === "similar" && !origin
                      ? "Chọn một điểm mẫu có đủ dữ liệu."
                      : !result.included
                        ? "Vùng chưa chứa tâm ô nào. Hãy vẽ rộng hơn."
                        : "Chưa có ô phù hợp. Thử mở rộng vùng hoặc đổi bộ lọc."}
                  </p>
                )}
                <details>
                  <summary>Cách tính và giới hạn</summary>
                  <p>
                    Điểm 0–100 dựa trên thứ hạng từng tiêu chí so với toàn Hà Nội. Càng ít cơ sở cùng ngành, điểm
                    cạnh tranh càng cao. Tiện ích gồm các điểm thu hút khách. Ngành bổ trợ gồm{" "}
                    {profiles[sector].related.map((s) => profiles[s].name).join(", ")}.
                  </p>
                  <p>
                    Độ tương đồng so sánh năm điểm thành phần theo trọng số. Cung tham chiếu chia tổng cơ sở theo
                    tỷ trọng dân số và tổng thu nhập ước tính, mỗi phần 50%.
                  </p>
                  <p>
                    Đây là chỉ báo sàng lọc trên lưới cấp 8. Độ phủ địa điểm có thể chưa đủ. Chênh lệch dương không
                    cho biết số cửa hàng nên mở. Cần kiểm tra giá thuê, giao thông và khách thực tế.
                  </p>
                </details>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
