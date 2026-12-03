import type { StyleSpecification } from "wemap-gl-js/esm";

export const regionalColors = {
  dark: { water: "#0d202b", land: "#1b2c32", vietnam: "#1d3035", coast: "#45585c", border: "#3b5055",
    road: "#36474b", express: "#57615a", river: "#355562", grid: "#476173" },
  light: { water: "#c8e2eb", land: "#edeadd", vietnam: "#e6eadc", coast: "#91a6a2", border: "#a5aaa2",
    road: "#b5b7a7", express: "#9f967e", river: "#93bac8", grid: "#8fb2bc" },
};

export function regionalStyle(dark: boolean): StyleSpecification {
  const colors = regionalColors[dark ? "dark" : "light"];
  return {
    version: 8,
    sources: { region: { type: "geojson", data: "/maps/nam-bo.geojson", tolerance: 0.65, maxzoom: 12 } },
    layers: [
      { id: "water", type: "background", paint: { "background-color": colors.water } },
      { id: "land", type: "fill", source: "region", filter: ["==", "class", "land"], paint: {
        "fill-color": ["case", ["==", ["get", "vietnam"], true], colors.vietnam, colors.land],
      } },
      { id: "coast", type: "line", source: "region", filter: ["==", "class", "land"], paint: {
        "line-color": colors.coast, "line-width": 0.9,
      } },
      { id: "boundaries", type: "line", source: "region", filter: ["==", "class", "province"], paint: {
        "line-color": colors.border, "line-width": 0.8, "line-dasharray": [3, 3],
      } },
      { id: "lakes", type: "fill", source: "region", filter: ["==", "class", "water"], paint: { "fill-color": colors.water } },
      { id: "rivers", type: "line", source: "region", filter: ["==", "class", "river"], paint: {
        "line-color": colors.river, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 9, 1.3],
      } },
      { id: "roads", type: "line", source: "region", filter: ["==", "class", "road"], paint: {
        "line-color": ["case", ["==", ["get", "major"], true], colors.express, colors.road],
        "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.35, 8, 0.9, 12, 2],
      } },
      { id: "grid", type: "line", source: "region", filter: ["==", "class", "grid"], paint: {
        "line-color": colors.grid, "line-width": 0.7, "line-opacity": 0.45, "line-dasharray": [2, 5],
      } },
    ],
  };
}

export const regionalLabels: { at: [number, number]; text: string; type?: string }[] = [
  { at: [106.70, 10.73], text: "TP. Hồ Chí Minh", type: "city" },
  { at: [106.63, 11.20], text: "BÌNH DƯƠNG" },
  { at: [107.41, 11.12], text: "ĐỒNG NAI" },
  { at: [106.08, 11.34], text: "TÂY NINH" },
  { at: [106.12, 10.72], text: "LONG AN" },
  { at: [105.72, 10.00], text: "Cần Thơ", type: "city" },
  { at: [106.11, 10.38], text: "TIỀN GIANG" },
  { at: [105.56, 10.59], text: "ĐỒNG THÁP" },
  { at: [107.20, 10.30], text: "Vũng Tàu", type: "city" },
  { at: [106.86, 11.76], text: "BÌNH PHƯỚC" },
  { at: [105.29, 11.30], text: "CAMPUCHIA", type: "country" },
  { at: [108.22, 9.80], text: "BIỂN ĐÔNG", type: "sea" },
];
