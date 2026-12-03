import type { Feature, FeatureCollection } from "geojson";
import { property } from "./geojson";

const hubs = [
  { region: "Thành phố Hồ Chí Minh", label: "TP. Hồ Chí Minh", at: [106.70, 10.79], count: 47 },
  { region: "Bình Dương", label: "Bình Dương", at: [106.63, 11.00], count: 28 },
  { region: "Đồng Nai", label: "Đồng Nai", at: [106.97, 10.98], count: 33 },
  { region: "Long An", label: "Long An", at: [106.39, 10.63], count: 18 },
  { region: "Bà Rịa - Vũng Tàu", label: "Vũng Tàu", at: [107.16, 10.45], count: 23 },
  { region: "Tây Ninh", label: "Tây Ninh", at: [106.13, 11.29], count: 14 },
  { region: "Cần Thơ", label: "Cần Thơ", at: [105.72, 10.07], count: 21 },
  { region: "Tiền Giang", label: "Tiền Giang", at: [106.26, 10.39], count: 10 },
  { region: "Đồng Tháp", label: "Đồng Tháp", at: [105.64, 10.47], count: 13 },
  { region: "Bình Phước", label: "Bình Phước", at: [106.87, 11.52], count: 13 },
  { region: "Bến Tre", label: "Bến Tre", at: [106.47, 10.23], count: 12 },
  { region: "Vĩnh Long", label: "Vĩnh Long", at: [105.97, 10.14], count: 8 },
];

const categories = ["Bán lẻ", "Ăn uống", "Dịch vụ", "Logistics", "Y tế", "Giáo dục"];
const source = "Dữ liệu giả lập để minh họa";
const periodEnd = "2024-12-31";
const collection = (features: Feature[]): FeatureCollection => ({ type: "FeatureCollection", features });

function makePoints(): Feature[] {
  return hubs.flatMap(({ region, label, at: [longitude, latitude], count }, hubIndex) => (
    Array.from({ length: count }, (_, index) => {
      const angle = index * 2.399963;
      const spread = Math.sqrt(index / count) * (hubIndex === 0 ? 0.24 : 0.145);
      const category = categories[(index * index + index + hubIndex) % 13 % categories.length];
      return {
        type: "Feature",
        id: `poi-${hubIndex}-${index}`,
        geometry: { type: "Point", coordinates: [
          longitude + Math.cos(angle) * spread,
          latitude + Math.sin(angle) * spread * 0.82,
        ] },
        properties: { name: `${category} ${label} ${index + 1}`, category, region, source, periodEnd },
      };
    })
  ));
}

function makeCells(): Feature[] {
  const radius = 0.061;
  const features: Feature[] = [];
  for (let row = 0; row < 29; row++) {
    for (let column = 0; column < 26; column++) {
      const longitude = 104.97 + (column + row % 2 / 2) * Math.sqrt(3) * radius;
      const latitude = 9.39 + row * radius * 1.5;
      const closest = hubs.map((hub) => ({
        hub, distance: Math.hypot(longitude - hub.at[0], (latitude - hub.at[1]) * 1.14),
      })).sort((a, b) => a.distance - b.distance)[0];
      const radiusLimit = (closest.hub.count + 20) / 150;
      if (closest.distance >= radiusLimit || (closest.distance > 0.2 && (row * 7 + column * 11) % 9 < 2)) continue;

      const corners = Array.from({ length: 6 }, (_, index) => {
        const angle = (index * 60 + 30) * Math.PI / 180;
        return [longitude + radius * Math.cos(angle), latitude + radius * Math.sin(angle)];
      });
      const score = Math.min(97, Math.round((1 - closest.distance / radiusLimit) * 72 + (column * 17 + row * 7) % 22 + 8));
      const code = `Ô ${row + 1}-${column + 1}`;
      features.push({
        type: "Feature", id: `cell-${row}-${column}`,
        geometry: { type: "Polygon", coordinates: [[...corners, corners[0]]] },
        properties: { name: code, code, region: closest.hub.region, score, source, periodEnd },
      });
    }
  }
  return features;
}

const points = collection(makePoints());
const cells = collection(makeCells());

export function createDemoLayers(basemap: FeatureCollection | undefined): Record<string, FeatureCollection> {
  const provinces = basemap?.features.filter((feature) => property(feature, "class") === "province" && property(feature, "name")) ?? [];
  const boundaries = provinces.map((feature) => ({
    ...feature,
    properties: { name: property(feature, "name"), code: property(feature, "code"), region: property(feature, "name"),
      source: "Natural Earth 5.1.2 · địa giới lịch sử" },
  }));
  const demographics = boundaries.map((feature, index) => ({
    ...feature,
    properties: { ...feature.properties, population: 180000 + ((index * 271337) % 980000), periodEnd, source },
  }));

  return { "dia-gioi": collection(boundaries), "dan-so": collection(demographics), poi: points, h3: cells };
}
