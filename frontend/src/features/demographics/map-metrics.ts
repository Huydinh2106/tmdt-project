import type { FeatureCollection } from "geojson";
import { hanoiId, hanoiSince } from "@/features/admin-units/hanoi";
import type { MapChoroplethScale } from "@/features/map/types/map-provider";
import wards from "./hanoi-wards.json";

export const metrics = {
  population: {
    label: "Dân số", field: "population", unit: "người",
    colors: ["#d3f5dc", "#88dfaf", "#33b681", "#07835b", "#004531"],
  },
  income: {
    label: "Thu nhập bình quân", field: "incomePerCapitaMonthlyVnd", unit: "đ/người/tháng",
    colors: ["#fff0ac", "#ffca61", "#fc8e27", "#d34a0a", "#812503"],
  },
  households: {
    label: "Số hộ", field: "households", unit: "hộ",
    colors: ["#d9f2ff", "#87d4fd", "#3896ed", "#1759bd", "#132e76"],
  },
  density: {
    label: "Mật độ dân số", field: "densityPerKm2", unit: "người/km²",
    colors: ["#f1e5ff", "#d2afff", "#ac73ed", "#773ac0", "#421373"],
  },
} as const;

export type DemographicMetric = keyof typeof metrics;
export const wardPeriods = wards.periods;
export const wardSource = wards.source;
const areas: Readonly<Record<string, number>> = wards.areasKm2;

export function wardPeriod(period: string | null) {
  return wardPeriods.find((date) => date.slice(0, 4) === period?.slice(0, 4)) ?? wardPeriods[0];
}

export function densityPerKm2(id: string, population: number | null) {
  const km2 = areas[id];
  return km2 > 0 && population !== null && Number.isFinite(population) ? Math.round(population / km2) : null;
}

function readNumber(value: unknown) {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
}

export function decorateWards(collection: FeatureCollection): FeatureCollection {
  return {
    ...collection,
    features: collection.features.map((feature) => {
      const props = feature.properties ?? {};
      const id = typeof props.adminUnitId === "string" ? props.adminUnitId : String(feature.id);
      const population = readNumber(props.population);
      return {
        ...feature,
        properties: {
          ...props, parentId: hanoiId, parentName: "Hà Nội", validFrom: hanoiSince,
          population, households: readNumber(props.households),
          incomePerCapitaMonthlyVnd: readNumber(props.incomePerCapitaMonthlyVnd),
          densityPerKm2: densityPerKm2(id, population),
        },
      };
    }),
  };
}

export function wardScale(collection: FeatureCollection, metric: DemographicMetric, period: string): MapChoroplethScale {
  const { field, label, unit, colors } = metrics[metric];
  const values = collection.features
    .map((feature) => readNumber(feature.properties?.[field]))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);

  // A stop is an inclusive lower bound. Keep ties together and never emit repeated step inputs.
  const thresholds = values.length
    ? [...new Set(colors.map((_, i) => values[Math.floor(i * values.length / colors.length)]))]
    : [];
  const stops: [number, string][] = thresholds.map((value, i) => [
    value, colors[thresholds.length === 1 ? 2 : Math.round(i * (colors.length - 1) / (thresholds.length - 1))],
  ]);
  return {
    property: field, label, unit, stops, fallbackColor: "#a8b1ba",
    contextLabel: period.slice(0, 4),
    quantiles: { maximum: values.at(-1) ?? null, missing: collection.features.length - values.length },
  };
}
