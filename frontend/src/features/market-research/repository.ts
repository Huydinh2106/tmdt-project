import { loadHanoiMarket, marketIncomeFilters, type Point, type Sector, contains, countPolygonOutlets } from "@market";
import { hanoiBounds, hanoiId, hanoiSince } from "@/features/admin-units/hanoi";
import { getLayerGeoJson } from "@/features/layers/repository";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

const view = { ...hanoiBounds, zoom: 10, center: [105.84, 21.03] as Point };

export function sessionExpired(error: unknown) {
  return !!error && typeof error === "object" &&
    (("status" in error && error.status === 401) ||
      ("code" in error && (error.code === "PGRST301" || error.code === "PGRST303")));
}

export async function fetchMarket(signal: AbortSignal) {
  const { data, error, status } = await getSupabaseBrowser().rpc("list_h3_datasets").abortSignal(signal);
  if (status === 401) throw Object.assign(new Error("Phiên đăng nhập đã hết hạn."), { status });
  if (error) throw error;
  return loadHanoiMarket(data, (bounds, periodStart) =>
    getLayerGeoJson(
      "h3",
      { ...view, ...bounds },
      {
        filters: {
          resolution: 8,
          periodStart,
          source: "webgis_h3_v2",
          metric: "poiCount",
        },
      },
      signal,
    ),
    () => getLayerGeoJson("dan-so", view, {
      adminLevel: "commune", asOfDate: hanoiSince, filters: marketIncomeFilters,
    }, signal),
  );
}

export async function fetchOutlets(polygon: Point[], sector: Sector, signal: AbortSignal) {
  return countPolygonOutlets(polygon, sector, async (params) => {
    const { data, error, status } = await getSupabaseBrowser().rpc("search_pois", params).abortSignal(signal);
    if (error) throw Object.assign(error, { status });
    return data;
  });
}

export async function fetchWards(signal: AbortSignal) {
  const collection = await getLayerGeoJson(
    "dia-gioi",
    view,
    {
      adminLevel: "commune",
      asOfDate: hanoiSince,
      filters: { parentId: hanoiId },
    },
    signal,
  );
  return collection.features.flatMap(({ geometry, properties }) => {
    const name: unknown = properties?.name;
    if (typeof name !== "string") return [];
    const polygons =
      geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : geometry.type === "Polygon"
          ? [geometry.coordinates]
          : [];
    return polygons.map((rings) => ({ name, rings: rings.map((r) => r.map(([x, y]): Point => [x!, y!])) }));
  });
}
export function wardAt(wards: Awaited<ReturnType<typeof fetchWards>> | undefined, point: Point) {
  return wards?.find(
    ({ rings }) => rings[0] && contains(rings[0], point) && !rings.slice(1).some((hole) => contains(hole, point)),
  )?.name;
}
