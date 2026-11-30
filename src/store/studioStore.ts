import type { StudioMode } from "@/lib/presets";
import type { ActiveTool, AdjustmentPayload } from "@/workers/protocol";

export interface StudioState {
  mode: StudioMode;
  activeTool: ActiveTool;
  colorCount: number;
  activeColorIndex: number;
  themePreset: string;
  aidaCount: number;
  zoom: number;
  panX: number;
  panY: number;
  isProcessing: boolean;
  hasImage: boolean;
  imageSize: { width: number; height: number };
  adjustments: AdjustmentPayload;
  statusMessage: string | null;
}

export const INITIAL_STUDIO_STATE: StudioState = {
  mode: "paint-by-number",
  activeTool: "fill",
  colorCount: 16,
  activeColorIndex: 1,
  themePreset: "Photo Match",
  aidaCount: 14,
  zoom: 1,
  panX: 0,
  panY: 0,
  isProcessing: false,
  hasImage: false,
  imageSize: { width: 0, height: 0 },
  adjustments: {
    brightness: 0,
    contrast: 1,
    saturation: 1,
    blurRadius: 1,
    minRegionArea: 24,
  },
  statusMessage: null,
};
