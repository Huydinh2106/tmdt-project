import type { ComponentType } from "react";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";

// Thay null bằng component của mảng này để mở từ mục Khác trên bản đồ.
export const workspacePanel: ComponentType<FeaturePanelProps> | null = null;
