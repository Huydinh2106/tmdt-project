import type { LngLatBoundsTuple, MapViewport } from "@/features/map/types/map-provider";
import type { AdminLevel } from "@/features/map/types/workspace-contracts";

export type MapBufferZone = {
  lng: number;
  lat: number;
  radiusMeters: number;
  label?: string;
};

export type MapAiAction =
  | { type: "selectAdminUnit"; unitId: string }
  | { type: "flyToBounds"; bounds: LngLatBoundsTuple; maxZoom?: number }
  | { type: "flyToPoint"; lng: number; lat: number; zoom?: number }
  | { type: "toggleLayer"; slug: string; visible: boolean }
  | { type: "setPoiFilter"; category?: string; query?: string; scope?: "auto" | "admin" | "viewport" }
  | { type: "setReferenceDate"; date: string }
  | { type: "drawBuffer"; lng: number; lat: number; radiusMeters: number; label?: string }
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

export type AiAssistantReply = {
  answerMarkdown: string;
  citations: AiCitation[];
  mapActions: MapAiAction[];
  suggestedFollowUps: string[];
};

export type AiChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: AiCitation[];
  mapActions?: MapAiAction[];
  suggestedFollowUps?: string[];
  toolSteps?: AiToolStep[];
  error?: boolean;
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
  poiFilter: {
    query: string;
    category: string;
    scope: "auto" | "admin" | "viewport";
  };
  h3Filter: {
    periodStart: string | null;
    resolution: number | null;
    metric: string;
  };
  bufferZone: MapBufferZone | null;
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

/**
 * Strict JSON Schema for structured WebGIS AI responses.
 * Every object has `additionalProperties: false` and lists all keys in `required`
 * with nullable union types so structured output never fails schema validation.
 */
export const AI_ASSISTANT_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answerMarkdown", "citations", "mapActions", "suggestedFollowUps"],
  properties: {
    answerMarkdown: {
      type: "string",
      description:
        "Câu trả lời của WebGIS AI bằng tiếng Việt, ngắn gọn, dùng số liệu thật trong hệ thống và không nhắc tên công nghệ hay mô hình phía sau.",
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
          "category",
          "query",
          "scope",
          "date",
          "radiusMeters",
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
              "setPoiFilter",
              "setReferenceDate",
              "drawBuffer",
              "clearBuffer",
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
          category: { type: ["string", "null"] },
          query: { type: ["string", "null"] },
          scope: { type: ["string", "null"], enum: ["auto", "admin", "viewport", null] },
          date: { type: ["string", "null"] },
          radiusMeters: { type: ["number", "null"] },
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
    case "setPoiFilter": {
      const category = typeof raw.category === "string" ? raw.category.trim() : undefined;
      const query = typeof raw.query === "string" ? raw.query.trim() : undefined;
      const scope =
        raw.scope === "auto" || raw.scope === "admin" || raw.scope === "viewport" ? raw.scope : undefined;
      return { type: "setPoiFilter", category, query, scope };
    }
    case "setReferenceDate": {
      const date = asString(raw.date);
      return date && DATE_RE.test(date) ? { type: "setReferenceDate", date } : null;
    }
    case "drawBuffer": {
      const lng = asNumber(raw.lng);
      const lat = asNumber(raw.lat);
      const radiusMeters = asNumber(raw.radiusMeters);
      if (lng === null || lat === null || radiusMeters === null) return null;
      if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
      const clampedRadius = Math.min(25_000, Math.max(100, Math.round(radiusMeters)));
      const label = asString(raw.label) ?? undefined;
      return { type: "drawBuffer", lng, lat, radiusMeters: clampedRadius, label };
    }
    case "clearBuffer":
      return { type: "clearBuffer" };
    default:
      return null;
  }
}

export function parseAiAssistantReply(rawText: string): AiAssistantReply {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      answerMarkdown: "WebGIS AI chưa nhận được phản hồi hợp lệ. Vui lòng thử hỏi lại.",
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
      citations: [],
      mapActions: [],
      suggestedFollowUps: [],
    };
  }

  if (!isRecord(parsed)) {
    return {
      answerMarkdown: trimmed,
      citations: [],
      mapActions: [],
      suggestedFollowUps: [],
    };
  }

  const answerMarkdown =
    typeof parsed.answerMarkdown === "string" && parsed.answerMarkdown.trim()
      ? parsed.answerMarkdown.trim()
      : trimmed;

  const citations: AiCitation[] = Array.isArray(parsed.citations)
    ? parsed.citations.flatMap((entry) => {
        if (!isRecord(entry)) return [];
        const label = asString(entry.label);
        const source = asString(entry.source);
        if (!label || !source) return [];
        const period = asString(entry.period) ?? undefined;
        return [{ label, source, period }];
      })
    : [];

  const mapActions: MapAiAction[] = Array.isArray(parsed.mapActions)
    ? parsed.mapActions.flatMap((entry) => {
        const action = parseMapAction(entry);
        return action ? [action] : [];
      })
    : [];

  const suggestedFollowUps: string[] = Array.isArray(parsed.suggestedFollowUps)
    ? parsed.suggestedFollowUps
        .map(asString)
        .filter((item): item is string => item !== null)
        .slice(0, 3)
    : [];

  return {
    answerMarkdown,
    citations,
    mapActions,
    suggestedFollowUps,
  };
}
