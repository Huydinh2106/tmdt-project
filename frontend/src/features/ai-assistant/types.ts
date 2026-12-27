import { inHanoi, type Search } from "@market";
import type { DemographicMetric } from "@/features/demographics/map-metrics";
import type { LngLatBoundsTuple, MapViewport } from "@/features/map/types/map-provider";
import type { AdminLevel } from "@/features/map/types/workspace-contracts";

export type MapBufferZone = {
  lng: number;
  lat: number;
  radiusMeters: number;
  radiiMeters?: number[];
  label?: string;
  categoryFilter?: string | null;
};

export type MapAiAction =
  | { type: "selectAdminUnit"; unitId: string }
  | { type: "flyToBounds"; bounds: LngLatBoundsTuple; maxZoom?: number }
  | { type: "flyToPoint"; lng: number; lat: number; zoom?: number }
  | { type: "setTransportFilter"; category: string }
  | { type: "toggleLayer"; slug: string; visible: boolean }
  | {
      type: "setPoiFilter";
      sector?: string;
      category?: string;
      query?: string;
      scope?: "auto" | "admin" | "viewport";
      displayMode?: "points" | "heatmap";
    }
  | { type: "setH3Filter"; resolution?: number; periodStart?: string; metric?: string }
  | {
      type: "setDemographicsFilter";
      periodStart?: string;
      metric?: DemographicMetric;
      source?: string;
    }
  | { type: "setReferenceDate"; date: string }
  | {
      type: "drawBuffer";
      lng: number;
      lat: number;
      radiusMeters: number;
      radiiMeters?: number[];
      label?: string;
    }
  | { type: "markSite"; lng: number; lat: number }
  | { type: "clearBuffer" };

export type AiCitation = {
  label: string;
  source: string;
  period?: string;
};

export type AiToolStep = {
  id: string;
  label: string;
  status: "running" | "done" | "error";
};

export type AiVisualTone = "accent" | "blue" | "amber" | "coral" | "slate" | "neutral";

export type AiKpiMetric = {
  label: string;
  value: string;
  hint?: string;
  tone?: AiVisualTone;
};

export type AiChartSeriesKey = "value" | "secondaryValue" | "tertiaryValue";

export type AiChartSeries = {
  key: AiChartSeriesKey;
  label: string;
  unit?: string;
  color?: AiVisualTone;
};

export type AiChartDatum = {
  label: string;
  value: number;
  secondaryValue?: number;
  tertiaryValue?: number;
  note?: string;
  unitId?: string;
  lng?: number;
  lat?: number;
};

export type AiTableColumn = {
  label: string;
  align?: "left" | "right" | "center";
  isNumeric?: boolean;
};

export type AiTableRow = {
  cells: string[];
  highlight?: boolean;
  unitId?: string;
  lng?: number;
  lat?: number;
};

export type AiChartVisualBlock<T extends "bar_chart" | "line_chart" | "donut_chart" = "bar_chart" | "line_chart" | "donut_chart"> = {
  type: T;
  title: string;
  subtitle?: string;
  series: AiChartSeries[];
  data: AiChartDatum[];
};

export type AiVisualBlock =
  | {
      type: "kpi_grid";
      title: string;
      subtitle?: string;
      metrics: AiKpiMetric[];
    }
  | AiChartVisualBlock<"bar_chart">
  | AiChartVisualBlock<"line_chart">
  | AiChartVisualBlock<"donut_chart">
  | {
      type: "table";
      title: string;
      subtitle?: string;
      columns: AiTableColumn[];
      rows: AiTableRow[];
    };

export type AiAssistantReply = {
  answerMarkdown: string;
  visuals: AiVisualBlock[];
  citations: AiCitation[];
  mapActions: MapAiAction[];
  suggestedFollowUps: string[];
};

export type AiChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  visuals?: AiVisualBlock[];
  citations?: AiCitation[];
  mapActions?: MapAiAction[];
  suggestedFollowUps?: string[];
  toolSteps?: AiToolStep[];
  error?: boolean;
  createdAt?: string;
};

export type AiConversationSummary = {
  id: string;
  title: string;
  isPinned: boolean;
  contextUnitId: string | null;
  contextUnitName: string | null;
  messageCount: number;
  lastMessagePreview: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
};

export type AiWorkspaceContext = {
  viewport: MapViewport | null;
  referenceDate: string;
  adminLevelFilter: "auto" | AdminLevel;
  selectedAdminUnit: {
    id: string;
    code: string;
    name: string;
    level: AdminLevel;
    parentName: string | null;
    regionName: string | null;
    validFrom: string | null;
    validTo: string | null;
  } | null;
  visibleLayers: string[];
  transportCategory?: string;
  poiFilter: {
    query: string;
    sector?: string;
    category: string;
    scope: "auto" | "admin" | "viewport";
    displayMode?: "points" | "heatmap";
  };
  demographicsFilter?: {
    periodStart: string | null;
    source: string | null;
    metric: DemographicMetric;
  };
  h3Filter: {
    periodStart: string | null;
    resolution: number | null;
    effectiveResolution: number;
    source: string | null;
    metric: string;
  };
  adminExplorer?: {
    choroplethMode: "none" | "population" | "income" | "pois";
    drilledProvinceName: string | null;
    comparedUnits: Array<{
      id: string;
      code: string;
      name: string;
      level: AdminLevel;
    }>;
  };
  bufferZone: MapBufferZone | null;
  research?: Search;
};

export type AiChatRequestPayload = {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  context: AiWorkspaceContext;
};

export type AiStreamEvent =
  | { type: "status"; message: string }
  | { type: "tool_start"; id: string; label: string }
  | { type: "tool_done"; id: string; label: string; failed?: boolean }
  | { type: "final"; reply: AiAssistantReply }
  | { type: "error"; message: string };

const TONE_ENUM = ["accent", "blue", "amber", "coral", "slate", "neutral", null] as const;

/**
 * Strict JSON Schema for structured WebGIS AI responses.
 * Every object has `additionalProperties: false` and lists all keys in `required`
 * with nullable union types so structured output never fails schema validation.
 */
export const AI_ASSISTANT_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answerMarkdown", "visuals", "citations", "mapActions", "suggestedFollowUps"],
  properties: {
    answerMarkdown: {
      type: "string",
      description:
        "Câu trả lời phân tích bằng tiếng Việt thật tự nhiên, gần gũi và sâu sắc như một chuyên gia người thật đang trò chuyện trực tiếp, diễn giải rõ bối cảnh với số liệu thật trong hệ thống và không nhắc tên công nghệ hay mô hình phía sau. Khi đã đưa bảng hoặc biểu đồ vào `visuals`, không lặp lại bảng Markdown thô trong văn bản này.",
    },
    visuals: {
      type: "array",
      description:
        "Các khối trực quan hóa dữ liệu (thẻ chỉ số KPI, biểu đồ cột so sánh, biểu đồ đường xu hướng, biểu đồ tròn cơ cấu, bảng đối chiếu tương tác) được dựng từ số liệu thật. Để `[]` với câu chào hỏi, xã giao hoặc giải thích khái niệm không có số liệu.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "title", "subtitle", "metrics", "series", "data", "columns", "rows"],
        properties: {
          type: {
            type: "string",
            enum: ["kpi_grid", "bar_chart", "line_chart", "donut_chart", "table"],
          },
          title: { type: "string" },
          subtitle: { type: ["string", "null"] },
          metrics: {
            type: ["array", "null"],
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label", "value", "hint", "tone"],
              properties: {
                label: { type: "string" },
                value: { type: "string" },
                hint: { type: ["string", "null"] },
                tone: { type: ["string", "null"], enum: TONE_ENUM },
              },
            },
          },
          series: {
            type: ["array", "null"],
            items: {
              type: "object",
              additionalProperties: false,
              required: ["key", "label", "unit", "color"],
              properties: {
                key: {
                  type: "string",
                  enum: ["value", "secondaryValue", "tertiaryValue"],
                },
                label: { type: "string" },
                unit: { type: ["string", "null"] },
                color: { type: ["string", "null"], enum: TONE_ENUM },
              },
            },
          },
          data: {
            type: ["array", "null"],
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "label",
                "value",
                "secondaryValue",
                "tertiaryValue",
                "note",
                "unitId",
                "lng",
                "lat",
              ],
              properties: {
                label: { type: "string" },
                value: { type: "number" },
                secondaryValue: { type: ["number", "null"] },
                tertiaryValue: { type: ["number", "null"] },
                note: { type: ["string", "null"] },
                unitId: { type: ["string", "null"] },
                lng: { type: ["number", "null"] },
                lat: { type: ["number", "null"] },
              },
            },
          },
          columns: {
            type: ["array", "null"],
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label", "align", "isNumeric"],
              properties: {
                label: { type: "string" },
                align: { type: ["string", "null"], enum: ["left", "right", "center", null] },
                isNumeric: { type: ["boolean", "null"] },
              },
            },
          },
          rows: {
            type: ["array", "null"],
            items: {
              type: "object",
              additionalProperties: false,
              required: ["cells", "highlight", "unitId", "lng", "lat"],
              properties: {
                cells: {
                  type: "array",
                  items: { type: "string" },
                },
                highlight: { type: ["boolean", "null"] },
                unitId: { type: ["string", "null"] },
                lng: { type: ["number", "null"] },
                lat: { type: ["number", "null"] },
              },
            },
          },
        },
      },
    },
    citations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "source", "period"],
        properties: {
          label: { type: "string" },
          source: { type: "string" },
          period: { type: ["string", "null"] },
        },
      },
    },
    mapActions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "type",
          "unitId",
          "bounds",
          "maxZoom",
          "lng",
          "lat",
          "zoom",
          "slug",
          "visible",
          "sector",
          "category",
          "query",
          "scope",
          "displayMode",
          "resolution",
          "periodStart",
          "metric",
          "source",
          "date",
          "radiusMeters",
          "radiiMeters",
          "label",
        ],
        properties: {
          type: {
            type: "string",
            enum: [
              "selectAdminUnit",
              "flyToBounds",
              "flyToPoint",
              "toggleLayer",
              "setTransportFilter",
              "setPoiFilter",
              "setH3Filter",
              "setDemographicsFilter",
              "setReferenceDate",
              "drawBuffer",
              "clearBuffer",
              "markSite",
            ],
          },
          unitId: { type: ["string", "null"] },
          bounds: {
            type: ["array", "null"],
            items: { type: "number" },
          },
          maxZoom: { type: ["number", "null"] },
          lng: { type: ["number", "null"] },
          lat: { type: ["number", "null"] },
          zoom: { type: ["number", "null"] },
          slug: { type: ["string", "null"] },
          visible: { type: ["boolean", "null"] },
          sector: { type: ["string", "null"] },
          category: { type: ["string", "null"] },
          query: { type: ["string", "null"] },
          scope: { type: ["string", "null"], enum: ["auto", "admin", "viewport", null] },
          displayMode: { type: ["string", "null"], enum: ["points", "heatmap", null] },
          resolution: { type: ["integer", "null"] },
          periodStart: { type: ["string", "null"] },
          metric: { type: ["string", "null"] },
          source: { type: ["string", "null"] },
          date: { type: ["string", "null"] },
          radiusMeters: { type: ["number", "null"] },
          radiiMeters: {
            type: ["array", "null"],
            items: { type: "number" },
          },
          label: { type: ["string", "null"] },
        },
      },
    },
    suggestedFollowUps: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const VALID_TONES = new Set<AiVisualTone>(["accent", "blue", "amber", "coral", "slate", "neutral"]);
const VALID_SERIES_KEYS = new Set<AiChartSeriesKey>(["value", "secondaryValue", "tertiaryValue"]);

function asVisualTone(value: unknown): AiVisualTone | undefined {
  return typeof value === "string" && VALID_TONES.has(value as AiVisualTone)
    ? (value as AiVisualTone)
    : undefined;
}

function parseOptionalLocation(raw: Record<string, unknown>): {
  unitId?: string;
  lng?: number;
  lat?: number;
} {
  const rawUnitId = asString(raw.unitId);
  const unitId = rawUnitId && UUID_RE.test(rawUnitId) ? rawUnitId : undefined;
  const rawLng = asNumber(raw.lng);
  const rawLat = asNumber(raw.lat);
  const validCoords =
    rawLng !== null &&
    rawLat !== null &&
    rawLng >= -180 &&
    rawLng <= 180 &&
    rawLat >= -90 &&
    rawLat <= 90;
  return {
    unitId,
    lng: validCoords ? rawLng : undefined,
    lat: validCoords ? rawLat : undefined,
  };
}

function parseVisualBlock(raw: unknown): AiVisualBlock | null {
  if (!isRecord(raw) || typeof raw.type !== "string") return null;
  const title = asString(raw.title);
  if (!title) return null;
  const subtitle = asString(raw.subtitle) ?? undefined;

  if (raw.type === "kpi_grid") {
    if (!Array.isArray(raw.metrics)) return null;
    const metrics: AiKpiMetric[] = raw.metrics
      .flatMap((entry) => {
        if (!isRecord(entry)) return [];
        const label = asString(entry.label);
        const value = asString(entry.value);
        if (!label || !value) return [];
        return [
          {
            label,
            value,
            hint: asString(entry.hint) ?? undefined,
            tone: asVisualTone(entry.tone),
          },
        ];
      })
      .slice(0, 6);
    if (metrics.length === 0) return null;
    return { type: "kpi_grid", title, subtitle, metrics };
  }

  if (raw.type === "bar_chart" || raw.type === "line_chart" || raw.type === "donut_chart") {
    if (!Array.isArray(raw.data)) return null;
    const data: AiChartDatum[] = raw.data
      .flatMap((entry) => {
        if (!isRecord(entry)) return [];
        const label = asString(entry.label);
        const value = asNumber(entry.value);
        if (!label || value === null) return [];
        const secondaryValue = asNumber(entry.secondaryValue) ?? undefined;
        const tertiaryValue = asNumber(entry.tertiaryValue) ?? undefined;
        const note = asString(entry.note) ?? undefined;
        const loc = parseOptionalLocation(entry);
        return [
          {
            label,
            value,
            secondaryValue,
            tertiaryValue,
            note,
            ...loc,
          },
        ];
      })
      .slice(0, 16);

    if (data.length === 0) return null;

    const parsedSeries: AiChartSeries[] = Array.isArray(raw.series)
      ? raw.series
          .flatMap((entry) => {
            if (!isRecord(entry)) return [];
            const key =
              typeof entry.key === "string" && VALID_SERIES_KEYS.has(entry.key as AiChartSeriesKey)
                ? (entry.key as AiChartSeriesKey)
                : null;
            const label = asString(entry.label);
            if (!key || !label) return [];
            return [
              {
                key,
                label,
                unit: asString(entry.unit) ?? undefined,
                color: asVisualTone(entry.color),
              },
            ];
          })
          .slice(0, 3)
      : [];

    const hasSecondary = data.some((d) => d.secondaryValue !== undefined);
    const hasTertiary = data.some((d) => d.tertiaryValue !== undefined);
    const effectiveSeries =
      parsedSeries.length > 0
        ? parsedSeries.filter(
            (s) =>
              s.key === "value" ||
              (s.key === "secondaryValue" && hasSecondary) ||
              (s.key === "tertiaryValue" && hasTertiary),
          )
        : [];

    const series: AiChartSeries[] =
      effectiveSeries.length > 0
        ? effectiveSeries
        : [{ key: "value", label: title, color: "accent" }];

    return {
      type: raw.type,
      title,
      subtitle,
      series,
      data,
    };
  }

  if (raw.type === "table") {
    if (!Array.isArray(raw.columns) || !Array.isArray(raw.rows)) return null;
    const columns: AiTableColumn[] = raw.columns
      .flatMap((entry) => {
        if (!isRecord(entry)) return [];
        const label = asString(entry.label);
        if (!label) return [];
        const align: AiTableColumn["align"] =
          entry.align === "left" || entry.align === "right" || entry.align === "center"
            ? entry.align
            : undefined;
        const isNumeric = typeof entry.isNumeric === "boolean" ? entry.isNumeric : undefined;
        return [{ label, align, isNumeric }];
      })
      .slice(0, 8);

    if (columns.length === 0) return null;

    const rows: AiTableRow[] = raw.rows
      .flatMap((entry) => {
        if (!isRecord(entry) || !Array.isArray(entry.cells)) return [];
        const rawCells = entry.cells.map((cell) =>
          cell === null || cell === undefined ? "—" : String(cell).trim(),
        );
        if (rawCells.every((c) => !c)) return [];
        const normalizedCells = columns.map((_, idx) => rawCells[idx] ?? "—");
        const highlight = entry.highlight === true ? true : undefined;
        const loc = parseOptionalLocation(entry);
        return [
          {
            cells: normalizedCells,
            highlight,
            ...loc,
          },
        ];
      })
      .slice(0, 25);

    if (rows.length === 0) return null;

    return {
      type: "table",
      title,
      subtitle,
      columns,
      rows,
    };
  }

  return null;
}

function parseMapAction(raw: unknown): MapAiAction | null {
  if (!isRecord(raw) || typeof raw.type !== "string") return null;

  switch (raw.type) {
    case "selectAdminUnit": {
      const unitId = asString(raw.unitId);
      return unitId && UUID_RE.test(unitId) ? { type: "selectAdminUnit", unitId } : null;
    }
    case "flyToBounds": {
      if (!Array.isArray(raw.bounds) || raw.bounds.length !== 4) return null;
      const nums = raw.bounds.map(asNumber);
      if (nums.some((n) => n === null)) return null;
      const [w, s, e, n] = nums as [number, number, number, number];
      if (w < -180 || e > 180 || s < -90 || n > 90 || w > e || s > n) return null;
      const maxZoom = asNumber(raw.maxZoom);
      return {
        type: "flyToBounds",
        bounds: [w, s, e, n],
        maxZoom: maxZoom !== null ? Math.min(18, Math.max(4, maxZoom)) : undefined,
      };
    }
    case "flyToPoint": {
      const lng = asNumber(raw.lng);
      const lat = asNumber(raw.lat);
      if (lng === null || lat === null || lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
      const zoom = asNumber(raw.zoom);
      return {
        type: "flyToPoint",
        lng,
        lat,
        zoom: zoom !== null ? Math.min(18, Math.max(4, zoom)) : undefined,
      };
    }
    case "toggleLayer": {
      const slug = asString(raw.slug);
      if (!slug || !SLUG_RE.test(slug) || typeof raw.visible !== "boolean") return null;
      return { type: "toggleLayer", slug, visible: raw.visible };
    }
    case "setTransportFilter": {
      if (raw.category !== null && typeof raw.category !== "string") return null;
      const category = raw.category?.trim() ?? "";
      return category.length <= 100 ? { type: "setTransportFilter", category } : null;
    }
    case "setPoiFilter": {
      const sector = typeof raw.sector === "string" ? raw.sector.trim().toLowerCase() : undefined;
      const category = typeof raw.category === "string" ? raw.category.trim() : undefined;
      const query = typeof raw.query === "string" ? raw.query.trim() : undefined;
      const scope =
        raw.scope === "auto" || raw.scope === "admin" || raw.scope === "viewport" ? raw.scope : undefined;
      const displayMode =
        raw.displayMode === "points" || raw.displayMode === "heatmap" ? raw.displayMode : undefined;
      return { type: "setPoiFilter", sector, category, query, scope, displayMode };
    }
    case "setH3Filter": {
      const rawRes = asNumber(raw.resolution);
      const resolution =
        rawRes !== null ? Math.min(15, Math.max(0, Math.trunc(rawRes))) : undefined;
      const rawPeriod = asString(raw.periodStart);
      const periodStart = rawPeriod && DATE_RE.test(rawPeriod) ? rawPeriod : undefined;
      const metric = asString(raw.metric) ?? undefined;
      return { type: "setH3Filter", resolution, periodStart, metric };
    }
    case "setDemographicsFilter": {
      const rawPeriod = asString(raw.periodStart);
      const periodStart = rawPeriod && DATE_RE.test(rawPeriod) ? rawPeriod : undefined;
      const metric =
        raw.metric === "population" || raw.metric === "households" || raw.metric === "income" || raw.metric === "density"
          ? raw.metric
          : undefined;
      const source = asString(raw.source) ?? undefined;
      return { type: "setDemographicsFilter", periodStart, metric, source };
    }
    case "setReferenceDate": {
      const date = asString(raw.date);
      return date && DATE_RE.test(date) ? { type: "setReferenceDate", date } : null;
    }
    case "markSite": {
      const lng = asNumber(raw.lng);
      const lat = asNumber(raw.lat);
      return lng !== null && lat !== null && inHanoi([lng, lat]) ? { type: "markSite", lng, lat } : null;
    }
    case "drawBuffer": {
      const lng = asNumber(raw.lng);
      const lat = asNumber(raw.lat);
      if (lng === null || lat === null) return null;
      if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
      const parsedRadii = Array.isArray(raw.radiiMeters)
        ? Array.from(
            new Set(
              raw.radiiMeters
                .map(asNumber)
                .filter((val): val is number => val !== null && val > 0)
                .map((val) => Math.min(25_000, Math.max(100, Math.round(val)))),
            ),
          )
            .sort((a, b) => a - b)
            .slice(0, 6)
        : [];
      const radiusMeters = asNumber(raw.radiusMeters);
      if (radiusMeters === null && parsedRadii.length === 0) return null;
      const clampedRadius =
        parsedRadii.length >= 2
          ? parsedRadii[parsedRadii.length - 1]!
          : Math.min(25_000, Math.max(100, Math.round(radiusMeters ?? parsedRadii[0]!)));
      const label = asString(raw.label) ?? undefined;
      return {
        type: "drawBuffer",
        lng,
        lat,
        radiusMeters: clampedRadius,
        ...(parsedRadii.length >= 2 ? { radiiMeters: parsedRadii } : {}),
        label,
      };
    }
    case "clearBuffer":
      return { type: "clearBuffer" };
    default:
      return null;
  }
}

export function formatVisualsForHistory(visuals?: AiVisualBlock[]): string {
  if (!visuals || visuals.length === 0) return "";
  const summaries = visuals.map((block) => {
    if (block.type === "kpi_grid") {
      const items = block.metrics.map((m) => `${m.label}: ${m.value}`).join(" | ");
      return `[KPI ${block.title}] ${items}`;
    }
    if (block.type === "table") {
      const head = block.columns.map((c) => c.label).join(" | ");
      const body = block.rows
        .slice(0, 10)
        .map((r) => r.cells.join(" | "))
        .join("; ");
      return `[Bảng ${block.title}] (${head}): ${body}`;
    }
    const seriesLabels = block.series.map((s) => (s.unit ? `${s.label} (${s.unit})` : s.label)).join(", ");
    const points = block.data
      .slice(0, 10)
      .map((d) => {
        const vals = [d.value, d.secondaryValue, d.tertiaryValue].filter((v) => v !== undefined).join("/");
        return `${d.label}=${vals}`;
      })
      .join(", ");
    return `[Biểu đồ ${block.title} - ${seriesLabels}] ${points}`;
  });
  return `\n\n(Dữ liệu bảng/biểu đồ đính kèm: ${summaries.join(" || ")})`;
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function stripMarkdownPreview(raw: string, maxLength = 240): string {
  const cleaned = raw
    .replace(/[*#`>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = cleaned || raw.trim();
  if (base.length <= maxLength) return base;
  return `${base.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export function deriveAiConversationTitle(firstPrompt: string): string {
  const cleaned = firstPrompt
    .replace(/[*#`>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Phân tích thị trường mới";

  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  const maxLen = 72;
  if (capitalized.length <= maxLen) return capitalized;

  const slice = capitalized.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace >= 42 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}

export function parseAiVisualBlocks(raw: unknown, maxItems = 4): AiVisualBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((entry) => {
      const block = parseVisualBlock(entry);
      return block ? [block] : [];
    })
    .slice(0, maxItems);
}

export function parseAiCitations(raw: unknown): AiCitation[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const label = asString(entry.label);
    const source = asString(entry.source);
    if (!label || !source) return [];
    const period = asString(entry.period) ?? undefined;
    return [{ label, source, period }];
  });
}

export function parseMapAiActions(raw: unknown): MapAiAction[] {
  if (!Array.isArray(raw)) return [];
  const sites = new Set<string>();
  return raw.flatMap((entry) => {
    const action = parseMapAction(entry);
    if (action?.type === "markSite") {
      const key = `${action.lng},${action.lat}`;
      if (sites.has(key) || sites.size >= 10) return [];
      sites.add(key);
    }
    return action ? [action] : [];
  });
}

type SitePin = Extract<MapAiAction, { type: "markSite" }>;

function sameSite(pin: SitePin, location: Pick<AiTableRow, "lng" | "lat">) {
  // Allow rounding to four decimals. Adjacent resolution-8 centers are much farther apart.
  return location.lng !== undefined && location.lat !== undefined &&
    Math.abs(pin.lng - location.lng) <= 0.000051 && Math.abs(pin.lat - location.lat) <= 0.000051;
}

export function bindRankedSites(
  actions: MapAiAction[],
  rankings: MapAiAction[][],
  visuals: AiVisualBlock[] = [],
): MapAiAction[] {
  const requested = actions.filter((action) => action.type === "markSite");
  const rows = visuals.flatMap((visual) => visual.type === "table" ? visual.rows : []);
  const pins = rankings.flatMap((ranking) => {
    const sites = ranking.filter((action) => action.type === "markSite");
    return rankings.length === 1 || sites.some((site) =>
      requested.some((pin) => sameSite(site, pin)) || rows.some((row) => sameSite(site, row)))
      ? sites : [];
  });
  // Use the first occurrence across tables, always retaining the tool coordinates.
  const displayed = rows.flatMap((row) => pins.filter((pin) => sameSite(pin, row)));
  return [
    ...actions.filter((action) => action.type !== "markSite"),
    ...parseMapAiActions([...displayed, ...pins]),
  ];
}

export function withSiteLabels(visuals: AiVisualBlock[], actions: MapAiAction[] = []): AiVisualBlock[] {
  const pins = actions.filter((action) => action.type === "markSite");
  if (!pins.length) return visuals;
  return visuals.map((visual) => {
    if (visual.type !== "table") return visual;
    const rows = visual.rows.map((row) => {
      const exact = pins.findIndex((pin) => pin.lng === row.lng && pin.lat === row.lat);
      const i = exact >= 0 ? exact : pins.findIndex((pin) => sameSite(pin, row));
      const pin = pins[i];
      return !pin ? row : {
        ...row,
        lng: pin.lng,
        lat: pin.lat,
        cells: [`Ghim ${i + 1} · ${row.cells[0]}`, ...row.cells.slice(1)],
      };
    });
    return { ...visual, rows };
  });
}

export function parseSuggestedFollowUps(raw: unknown, maxItems = 3): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(asString)
    .filter((item): item is string => item !== null)
    .slice(0, maxItems);
}

export function parseAiToolSteps(raw: unknown): AiToolStep[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const id = asString(entry.id);
    const label = asString(entry.label);
    if (!id || !label) return [];
    const status: AiToolStep["status"] =
      entry.status === "running" || entry.status === "error" || entry.status === "done"
        ? entry.status
        : "done";
    return [{ id, label, status }];
  });
}

export function parseAiAssistantReply(rawText: string): AiAssistantReply {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      answerMarkdown: "WebGIS AI chưa nhận được phản hồi hợp lệ. Vui lòng thử hỏi lại.",
      visuals: [],
      citations: [],
      mapActions: [],
      suggestedFollowUps: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    // Fallback gracefully if provider returned plain Markdown text
    return {
      answerMarkdown: trimmed,
      visuals: [],
      citations: [],
      mapActions: [],
      suggestedFollowUps: [],
    };
  }

  if (!isRecord(parsed)) {
    return {
      answerMarkdown: trimmed,
      visuals: [],
      citations: [],
      mapActions: [],
      suggestedFollowUps: [],
    };
  }

  const answerMarkdown =
    typeof parsed.answerMarkdown === "string" && parsed.answerMarkdown.trim()
      ? parsed.answerMarkdown.trim()
      : trimmed;

  return {
    answerMarkdown,
    visuals: parseAiVisualBlocks(parsed.visuals, 4),
    citations: parseAiCitations(parsed.citations),
    mapActions: parseMapAiActions(parsed.mapActions),
    suggestedFollowUps: parseSuggestedFollowUps(parsed.suggestedFollowUps, 3),
  };
}
