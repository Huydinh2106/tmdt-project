import { useQuery } from "@tanstack/react-query";
import { ContextualAiCta } from "@/components/workspace-panel/panel-primitives";
import { featureCenter } from "@/features/layers/geojson";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import type { MapViewport } from "@/features/map/types/map-provider";
import { useMapStore } from "@/stores/map-store";
import { rankH3Potential } from "./repository";
import type { H3DatasetOption } from "./types";

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

type RankingProps = Pick<FeaturePanelProps, "userId" | "onSelectFeature" | "onNavigateTab"> & {
  aiPrompt: string;
  viewport: MapViewport;
  dataset: H3DatasetOption;
  metric: string;
};

export function PotentialRanking({
  userId, viewport, dataset, metric, onSelectFeature, onNavigateTab, aiPrompt,
}: RankingProps) {
  const focusPoint = useMapStore((state) => state.focusPoint);
  const { west, south, east, north } = viewport;
  const ranking = useQuery({
    queryKey: ["h3-potential", userId, dataset.periodStart, dataset.resolution, dataset.source,
      metric, west, south, east, north],
    queryFn: ({ signal }) => rankH3Potential(dataset, metric, viewport, signal),
    staleTime: 60_000,
  });

  return (
    <section className="gis-chart-card" aria-label="Ô tiềm năng trong vùng xem">
      <div className="gis-chart-header">
        <h3>Top 5 ô tiềm năng</h3>
        <span className="gis-chart-meta">Người/điểm</span>
      </div>
      {ranking.isPending ? (
        <p role="status">Đang xếp hạng trong vùng xem…</p>
      ) : ranking.isError ? (
        <p role="alert">
          Chưa tải được các ô nổi bật.{" "}
          <button className="gis-text-button" type="button" onClick={() => void ranking.refetch()}>Thử lại</button>
        </p>
      ) : !ranking.data.length ? (
        <p className="gis-small-note">Vùng xem chưa có ô vừa có dân cư vừa có điểm cùng ngành.</p>
      ) : (
        <>
          {ranking.data.map((feature, index) => {
            const center = featureCenter(feature);
            const props = feature.properties;
            if (!center || !props) return null;
            return (
              <button
                type="button"
                className="gis-neutral-button gis-compact-button"
                style={{ width: "100%", justifyContent: "space-between", marginTop: 4, fontVariantNumeric: "tabular-nums" }}
                key={props.h3Index}
                onClick={() => {
                  focusPoint(center, Math.max(viewport.zoom, Math.min(18, 2 * dataset.resolution - 4)));
                  onSelectFeature({ layerId: "h3", feature, at: center });
                }}
              >
                <span>{index + 1}. {props.h3Index}</span>
                <strong>{number.format(props.metricValue)}</strong>
              </button>
            );
          })}
          <p className="gis-small-note">Xếp theo tỷ lệ dương cao nhất trong vùng xem. Chọn một ô để xem chi tiết.</p>
          <ContextualAiCta
            label="Nhờ WebGIS AI so sánh các ô nổi bật"
            onNavigateTab={onNavigateTab}
            prompt={`${aiPrompt} So sánh các ô nổi bật sau theo số người/điểm: ${ranking.data.map(({ properties }) =>
              `${properties?.h3Index} (${number.format(properties?.metricValue)})`
            ).join(", ")}. Nêu các yếu tố cần khảo sát thêm.`}
          />
        </>
      )}
    </section>
  );
}
