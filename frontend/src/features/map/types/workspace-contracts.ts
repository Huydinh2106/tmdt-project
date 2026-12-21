import type { Geometry } from "geojson";
import type { LayerDefinition } from "@/features/layers/catalog";
import type { LngLatBoundsTuple, MapPadding, MapSelection, MapViewport } from "./map-provider";

export type AdminLevel = "province" | "district" | "commune";

export type WorkspaceTab =
  | "layers"
  | "overview"
  | "admin"
  | "demographics"
  | "poi"
  | "h3"
  | "research"
  | "buffer"
  | "custom-layers"
  | "isochrone"
  | "coverage-overlap"
  | "brands"
  | "network-optimization"
  | "business-import"
  | "ai";

export type LeftWorkspaceTab = Exclude<WorkspaceTab, "layers" | "overview" | "demographics">;

export type SelectedAdminUnit = {
  id: string;
  code: string;
  name: string;
  level: AdminLevel;
  validFrom: string | null;
  validTo: string | null;
  parentId: string | null;
  parentName: string | null;
  regionName: string | null;
  source: string | null;
  bounds: LngLatBoundsTuple | null;
  geometry?: Geometry | null;
};

export type MapFocusCommand =
  | { type: "point"; at: [number, number]; zoom?: number; nonce: number }
  | { type: "bounds"; bounds: LngLatBoundsTuple; padding?: MapPadding; maxZoom?: number; nonce: number };

/**
 * Shared props injected by MapWorkspace into every domain panel (Người 1–5).
 * Teammates only need to edit files inside their own `frontend/src/features/<module>/` folder.
 */
export type FeaturePanelProps = {
  userId: string | null;
  configured: boolean;
  viewport: MapViewport | null;
  selectedAdminUnit: SelectedAdminUnit | null;
  referenceDate: string;
  onSelectFeature: (selection: MapSelection | null) => void;
  onSelectAdminUnit: (unit: SelectedAdminUnit | null) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
};

/**
 * Shared props injected by DetailDrawer into each domain's feature detail renderer.
 */
export const HISTORICAL_PRESET_DATE = "2024-06-01";

export type FeatureDetailProps = {
  selection: MapSelection;
  layer: LayerDefinition | undefined;
  userId: string | null;
  configured: boolean;
  selectedAdminUnit: SelectedAdminUnit | null;
  referenceDate: string;
  onSelectAdminUnit: (unit: SelectedAdminUnit | null) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onClose: () => void;
};

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isUnitValidOnDate(validFrom: string | null, validTo: string | null, date: string): boolean {
  if (!validFrom) return true;
  if (date < validFrom) return false;
  if (validTo && date >= validTo) return false;
  return true;
}

export function adminLevelLabel(level: string): string {
  if (level === "province") return "Thành phố";
  if (level === "district") return "Quận / Huyện (lịch sử)";
  if (level === "commune") return "Phường / Xã";
  return level;
}

export function adminFocusMaxZoom(level: AdminLevel | string | null | undefined): number {
  if (level === "commune") return 14;
  if (level === "district") return 12;
  return 10;
}

export function formatViDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatAdminSourceLabel(source: string | null | undefined): string {
  if (!source || !source.trim()) return "—";
  const cleaned = source
    .split(/\s*[·|]\s*/)
    .map((segment) => segment.trim())
    .filter(
      (segment) =>
        segment.length > 0 &&
        !/vietnamese-provinces-database/i.test(segment) &&
        !/\bMIT\b/i.test(segment) &&
        !/^[a-z0-9_-]+(?:\s+v?\d+\.\d+(?:\.\d+)?)$/i.test(segment),
    )
    .join(" · ");
  return cleaned || "Danh mục hành chính Việt Nam";
}
