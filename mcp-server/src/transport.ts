import { z } from "zod";

export const transportInput = {
  unitId: z.string().uuid().optional().describe("UUID phường, xã hoặc Hà Nội."),
  category: z.string().trim().min(1).max(100).optional().describe("Tên loại chính xác, ví dụ Điểm dừng xe buýt, Ga metro, Trạm sạc xe điện. Bỏ trống để xem cơ cấu."),
  query: z.string().trim().max(160).default("").describe("Tên điểm, mã điểm hoặc đơn vị vận hành."),
  near: z.object({
    lng: z.number().min(105.27).max(106.09),
    lat: z.number().min(20.53).max(21.42),
    radiusMeters: z.number().int().min(1).max(50000),
  }).optional().describe("Tìm quanh một tọa độ, sắp xếp theo khoảng cách đường chim bay."),
  limit: z.number().int().min(1).max(30).default(10),
};

const collection = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(z.object({
    id: z.string(),
    geometry: z.object({ type: z.literal("Point"), coordinates: z.tuple([
      z.number().min(105.27).max(106.09), z.number().min(20.53).max(21.42),
    ]) }),
    properties: z.object({
      name: z.string(), category: z.string(), adminUnitId: z.string().uuid(),
      adminUnitName: z.string(), asOf: z.string(), stopRef: z.string().optional(),
      address: z.string().optional(), operator: z.string().optional(),
    }),
  })),
});

function normalize(text: string) {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d");
}

function meters(x: number, y: number, lng: number, lat: number) {
  const r = Math.PI / 180;
  const a = Math.sin((lat - y) * r / 2) ** 2 + Math.cos(y * r) * Math.cos(lat * r) * Math.sin((lng - x) * r / 2) ** 2;
  return 12742017.6 * Math.asin(Math.sqrt(a));
}

export function summarizeTransport(raw: unknown, args: z.infer<z.ZodObject<typeof transportInput>>) {
  const { features } = collection.parse(raw);
  const needle = normalize(args.query);
  const counts = new Map<string, number>();
  const results = features.flatMap(({ id, properties: p, geometry }) => {
    const [lng, lat] = geometry.coordinates;
    if (needle && !normalize([p.name, p.stopRef, p.operator].join(" ")).includes(needle)) return [];
    const distance = args.near && meters(lng, lat, args.near.lng, args.near.lat);
    if (args.near && distance !== undefined && distance > args.near.radiusMeters) return [];
    counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [{ id, ...p, lng, lat, distanceMeters: distance === undefined ? undefined : Math.round(distance) }];
  });
  if (args.near) results.sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
  return {
    source: "© OpenStreetMap contributors · Geofabrik · ODbL 1.0",
    asOf: features[0]?.properties.asOf ?? null,
    total: results.length, byCategory: Object.fromEntries(counts),
    points: results.slice(0, args.limit),
    note: "Điểm hạ tầng được đếm riêng. Hai chiều có thể có điểm dừng khác nhau. Không suy ra lịch chạy, lưu lượng hay tình trạng hoạt động.",
  };
}
