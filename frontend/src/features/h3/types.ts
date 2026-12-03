export type H3DatasetOption = {
  periodStart: string;
  resolution: number;
  source: string;
};

export type H3MetricDefinition = {
  key: string;
  label: string;
  unit: string;
  stops: [number, string][];
};

export const defaultH3Metrics: H3MetricDefinition[] = [
  {
    key: "poiCount",
    label: "Số POI theo ô",
    unit: "POI",
    stops: [
      [0, "#204d4c"],
      [5, "#28766c"],
      [20, "#35a38a"],
      [50, "#77f2c7"],
    ],
  },
];
