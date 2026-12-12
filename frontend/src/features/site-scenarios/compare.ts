import { BUFFER_PRESET_RADII, type MultiRingMetricMode } from "@/features/buffer/types";
import { MAX_COMPARE_RINGS, type SiteScenario } from "./types";

function sortedUnique(values: number[]): number[] {
  return Array.from(new Set(values.map((value) => Math.round(value)))).sort((a, b) => a - b);
}

function sameRings(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Shared ring set for comparing sites saved with different configurations (single ring or 2–4 rings).
 * Identical configurations are kept as-is. Otherwise every saved radius is merged; when that exceeds
 * four rings, radii shared by more sites win, then smaller radii.
 */
export function defaultCompareRings(scenarios: SiteScenario[]): number[] {
  if (scenarios.length === 0) return [];
  const first = sortedUnique(scenarios[0]!.radiiMeters);
  if (scenarios.every((scenario) => sameRings(sortedUnique(scenario.radiiMeters), first))) {
    return first.slice(0, MAX_COMPARE_RINGS);
  }

  const frequency = new Map<number, number>();
  for (const scenario of scenarios) {
    for (const radius of sortedUnique(scenario.radiiMeters)) {
      frequency.set(radius, (frequency.get(radius) ?? 0) + 1);
    }
  }
  const ranked = [...frequency.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([radius]) => radius);
  return sortedUnique(ranked.slice(0, MAX_COMPARE_RINGS));
}

/** Rings offered as chips: the standard presets plus any custom radius a selected site was saved with. */
export function compareRingChoices(scenarios: SiteScenario[]): number[] {
  return sortedUnique([...BUFFER_PRESET_RADII, ...scenarios.flatMap((scenario) => scenario.radiiMeters)]);
}

/** Toggle one ring while keeping between one and four rings selected. */
export function toggleCompareRing(current: number[], radius: number): number[] {
  if (current.includes(radius)) {
    return current.length <= 1 ? current : current.filter((value) => value !== radius);
  }
  if (current.length >= MAX_COMPARE_RINGS) return current;
  return sortedUnique([...current, radius]);
}

/**
 * A single ring already means "0 → R", so any single-ring site makes cumulative figures the fair default.
 * When every site is multi-ring, keep how the first one was being read.
 */
export function defaultCompareMetricMode(scenarios: SiteScenario[]): MultiRingMetricMode {
  if (scenarios.some((scenario) => scenario.mode === "single")) return "cumulative";
  return scenarios[0]?.ringMetricMode ?? "band";
}

/** Keep the POI group when every site filtered the same one; otherwise compare across all groups. */
export function defaultCompareCategory(scenarios: SiteScenario[]): { category: string | null; mixed: boolean } {
  const categories = new Set(scenarios.map((scenario) => scenario.category ?? ""));
  if (categories.size === 1) {
    const only = [...categories][0] ?? "";
    return { category: only || null, mixed: false };
  }
  return { category: null, mixed: true };
}

export function describeMix(scenarios: SiteScenario[]): string | null {
  const singles = scenarios.filter((scenario) => scenario.mode === "single").length;
  const multis = scenarios.length - singles;
  const allSame = scenarios.every((scenario) =>
    sameRings(sortedUnique(scenario.radiiMeters), sortedUnique(scenarios[0]?.radiiMeters ?? [])),
  );
  if (allSame) return null;
  const parts = [singles ? `${singles} đơn vòng` : null, multis ? `${multis} đa vành đai` : null].filter(Boolean);
  return `Các điểm dùng cấu hình vành khác nhau (${parts.join(", ")})`;
}

/** Ring saved by the most sites (ties: smaller radius), so the detail view opens where sites overlap. */
export function mostSharedRing(scenarios: SiteScenario[], rings: number[]): number | null {
  let best: { radius: number; count: number } | null = null;
  for (const radius of rings) {
    const count = scenarios.filter((scenario) => scenario.radiiMeters.some((saved) => Math.round(saved) === radius)).length;
    if (!best || count > best.count) best = { radius, count };
  }
  return best?.radius ?? null;
}

/** Index of the strictly largest value; null when fewer than two values exist or the top is tied. */
export function highestIndex(values: Array<number | null | undefined>): number | null {
  const present = values
    .map((value, index) => ({ value, index }))
    .filter((entry): entry is { value: number; index: number } => typeof entry.value === "number");
  if (present.length < 2) return null;
  const sorted = [...present].sort((a, b) => b.value - a.value);
  return sorted[0]!.value > sorted[1]!.value ? sorted[0]!.index : null;
}

export function sameCenter(a: [number, number], b: [number, number]): boolean {
  return Math.abs(a[0] - b[0]) < 1e-5 && Math.abs(a[1] - b[1]) < 1e-5;
}

/** Same center, same rings and same POI group means the survey is already saved. */
export function findSavedMatch(
  scenarios: SiteScenario[],
  center: [number, number],
  radiiMeters: number[],
  category: string | null,
): SiteScenario | null {
  const rings = sortedUnique(radiiMeters);
  return (
    scenarios.find(
      (scenario) =>
        sameCenter(scenario.center, center) &&
        sameRings(sortedUnique(scenario.radiiMeters), rings) &&
        (scenario.category ?? null) === (category || null),
    ) ?? null
  );
}
