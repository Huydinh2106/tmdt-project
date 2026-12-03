import type { StyleSpecification } from "wemap-gl-js/esm";

export const regionalColors = {
  dark: {
    water: "#0d202b",
    land: "#1b2c32",
    vietnam: "#1f353b",
    coast: "#4b6268",
    border: "#3b5055",
    road: "#36474b",
    express: "#57615a",
    river: "#355562",
    grid: "#476173",
  },
  light: {
    water: "#c8e2eb",
    land: "#edeadd",
    vietnam: "#e4ead9",
    coast: "#8ea4a0",
    border: "#a5aaa2",
    road: "#b5b7a7",
    express: "#9f967e",
    river: "#93bac8",
    grid: "#8fb2bc",
  },
};

export function regionalStyle(dark: boolean): StyleSpecification {
  const colors = regionalColors[dark ? "dark" : "light"];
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

export const vietnamLabels: { at: [number, number]; text: string; type?: string }[] = [
  { at: [105.85, 21.03], text: "Hà Nội", type: "city" },
  { at: [106.68, 20.85], text: "Hải Phòng", type: "city" },
  { at: [105.69, 18.67], text: "Vinh" },
  { at: [107.59, 16.46], text: "Huế" },
  { at: [108.21, 16.05], text: "Đà Nẵng", type: "city" },
  { at: [109.19, 12.24], text: "Nha Trang" },
  { at: [106.70, 10.78], text: "TP. Hồ Chí Minh", type: "city" },
  { at: [105.78, 10.04], text: "Cần Thơ", type: "city" },
  { at: [112.0, 16.5], text: "QĐ. HOÀNG SA", type: "sea" },
  { at: [114.2, 10.0], text: "QĐ. TRƯỜNG SA", type: "sea" },
  { at: [112.8, 13.8], text: "BIỂN ĐÔNG", type: "sea" },
];

export const regionalLabels = vietnamLabels;
