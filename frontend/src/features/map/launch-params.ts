import { hanoiBounds } from "@/features/admin-units/hanoi";
import type { LeftWorkspaceTab } from "./types/workspace-contracts";

export type MapLaunchPreset = "hanoi-fnb" | "admin-lineage" | "h3-hotspot" | "buffer-site";

export type MapLaunchParams = {
  preset?: MapLaunchPreset;
  tab?: LeftWorkspaceTab;
  chat?: string;
  unit?: string;
  date?: string;
  layer?: string;
  poiCategory?: string;
  prompt?: string;
  lat?: number;
  lng?: number;
  zoom?: number;
};

const VALID_PRESETS = new Set<MapLaunchPreset>([
  "hanoi-fnb",
  "admin-lineage",
  "h3-hotspot",
  "buffer-site",
]);

const VALID_TABS = new Set<LeftWorkspaceTab>([
  "admin",
  "poi",
  "h3",
  "buffer",
  "custom-layers",
  "ai",
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const LAYER_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,79}$/i;

function pickFirst(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseFiniteInRange(
  value: string | string[] | undefined,
  min: number,
  max: number,
): number | undefined {
  const text = pickFirst(value);
  if (!text) return undefined;
  const num = Number(text);
  if (!Number.isFinite(num) || num < min || num > max) return undefined;
  return num;
}

export function parseMapLaunchParams(
  raw: Record<string, string | string[] | undefined>,
): MapLaunchParams | null {
  const parsed: MapLaunchParams = {};

  const preset = pickFirst(raw.preset);
  if (preset && VALID_PRESETS.has(preset as MapLaunchPreset)) {
    parsed.preset = preset as MapLaunchPreset;
  }

  const tab = pickFirst(raw.tab);
  if (tab && VALID_TABS.has(tab as LeftWorkspaceTab)) {
    parsed.tab = tab as LeftWorkspaceTab;
  }

  const chat = pickFirst(raw.chat);
  if (chat && (chat === "__new__" || UUID_REGEX.test(chat))) {
    parsed.chat = chat;
  }

  const unit = pickFirst(raw.unit);
  if (unit && UUID_REGEX.test(unit)) {
    parsed.unit = unit;
  }

  const date = pickFirst(raw.date);
  if (date && ISO_DATE_REGEX.test(date)) {
    parsed.date = date;
  }

  const layer = pickFirst(raw.layer);
  if (layer && LAYER_SLUG_REGEX.test(layer)) {
    parsed.layer = layer;
  }

  const poiCategory = pickFirst(raw.poiCategory);
  if (poiCategory) {
    parsed.poiCategory = poiCategory.slice(0, 120);
  }

  const prompt = pickFirst(raw.prompt);
  if (prompt) {
    parsed.prompt = prompt.slice(0, 500);
  }

  const lat = parseFiniteInRange(raw.lat, hanoiBounds.south, hanoiBounds.north);
  const lng = parseFiniteInRange(raw.lng, hanoiBounds.west, hanoiBounds.east);
  if (lat !== undefined && lng !== undefined) {
    parsed.lat = lat;
    parsed.lng = lng;
  }

  const zoom = parseFiniteInRange(raw.zoom, 4, 19);
  if (zoom !== undefined) {
    parsed.zoom = zoom;
  }

  return hasMapLaunchParams(parsed) ? parsed : null;
}

export function hasMapLaunchParams(params: MapLaunchParams | null | undefined): boolean {
  if (!params) return false;
  return Boolean(
    params.preset ||
      params.tab ||
      params.chat ||
      params.unit ||
      params.date ||
      params.layer ||
      params.poiCategory ||
      params.prompt ||
      (params.lat !== undefined && params.lng !== undefined) ||
      params.zoom !== undefined,
  );
}
