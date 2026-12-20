import type { StyleSpecification } from "wemap-gl-js/esm";

export const regionalColors = {
  water: "#c8e2eb",
  land: "#edeadd",
  vietnam: "#e4ead9",
  coast: "#8ea4a0",
  border: "#a5aaa2",
  road: "#b5b7a7",
  express: "#9f967e",
  river: "#93bac8",
  grid: "#8fb2bc",
};

export function regionalStyle(): StyleSpecification {
  const colors = regionalColors;
  return {
    version: 8,
    sources: {
      region: { type: "geojson", data: "/maps/nam-bo.geojson", tolerance: 0.65, maxzoom: 12 },
    },
    layers: [
      { id: "water", type: "background", paint: { "background-color": colors.water } },
      {
        id: "land",
        type: "fill",
        source: "region",
        filter: ["==", "class", "land"],
        paint: {
          "fill-color": ["case", ["==", ["get", "vietnam"], true], colors.vietnam, colors.land],
        },
      },
      {
        id: "coast",
        type: "line",
        source: "region",
        filter: ["==", "class", "land"],
        paint: { "line-color": colors.coast, "line-width": 0.9 },
      },
      {
        id: "boundaries",
        type: "line",
        source: "region",
        filter: ["==", "class", "province"],
        paint: {
          "line-color": colors.border,
          "line-width": 0.75,
          "line-dasharray": [3, 3],
        },
      },
      {
        id: "lakes",
        type: "fill",
        source: "region",
        filter: ["==", "class", "water"],
        paint: { "fill-color": colors.water },
      },
      {
        id: "rivers",
        type: "line",
        source: "region",
        filter: ["==", "class", "river"],
        paint: {
          "line-color": colors.river,
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 9, 1.3],
        },
      },
      {
        id: "roads",
        type: "line",
        source: "region",
        filter: ["==", "class", "road"],
        paint: {
          "line-color": ["case", ["==", ["get", "major"], true], colors.express, colors.road],
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.35, 8, 0.9, 12, 2],
        },
      },
      {
        id: "grid",
        type: "line",
        source: "region",
        filter: ["==", "class", "grid"],
        paint: {
          "line-color": colors.grid,
          "line-width": 0.7,
          "line-opacity": 0.4,
          "line-dasharray": [2, 5],
        },
      },
    ],
  };
}

export const regionalLabels: { at: [number, number]; text: string; type?: string }[] = [
  { at: [105.85, 21.03], text: "Hà Nội", type: "city" },
];
