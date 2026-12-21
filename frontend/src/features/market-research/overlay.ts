import type { FeatureCollection } from "geojson";
import type { Point } from "@market";
import type { FocusedAiSite } from "./store";

export function showSites(points: Point[], focus: FocusedAiSite | null = null): FeatureCollection {
  const data: FeatureCollection = {
    type: "FeatureCollection",
    features: points.map((coordinates, i) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates },
      properties: { kind: "rank", label: String(i + 1) },
    })),
  };
  if (focus) {
    // Place the chosen badge first so nearby ranks move aside, keeping their original numbers.
    const index = points.findIndex(([lng, lat]) => lng === focus.at[0] && lat === focus.at[1]);
    if (index >= 0) data.features.splice(index, 1);
    data.features.unshift({
      type: "Feature",
      geometry: { type: "Point", coordinates: focus.at },
      properties: { kind: "rank", label: index >= 0 ? String(index + 1) : "", focusLabel: focus.label },
    });
  }
  return data;
}

export function makeOverlay(
  points: Point[],
  reference: Point | null,
  region: Point[],
  drawing: boolean,
  selected: Point[] = [],
) {
  const data: FeatureCollection = showSites(drawing ? [] : points);
  if (reference && !drawing)
    data.features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: reference },
      properties: { kind: "reference" },
    });
  if (drawing)
    for (const coordinates of region)
      data.features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates },
        properties: { kind: "vertex" },
      });
  for (const ring of [region, ...(drawing ? [] : [selected])]) {
    if (ring.length < 2) continue;
    data.features.push({
      type: "Feature",
      properties: { kind: ring === region ? "region" : "selected" },
      geometry: { type: "LineString", coordinates: drawing ? ring : [...ring, ring[0]!] },
    });
  }
  return data;
}
