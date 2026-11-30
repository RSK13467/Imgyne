import type { StudioMode } from "@/lib/presets";

export type ActiveTool = "fill" | "brush" | "eraser" | "pan" | "crop";

export interface AdjustmentPayload {
  brightness: number;
  contrast: number;
  saturation: number;
  blurRadius: number;
  minRegionArea: number;
}

export type WorkerRequest =
  | {
      type: "init";
      canvas: OffscreenCanvas;
    }
  | {
      type: "load-image";
      width: number;
      height: number;
      rgbaBuffer: ArrayBuffer;
    }
  | {
      type: "set-mode";
      mode: StudioMode;
    }
  | {
      type: "adjustments";
      payload: AdjustmentPayload;
    }
  | {
      type: "tap-fill";
      x: number;
      y: number;
      colorIndex: number;
    }
  | {
      type: "set-viewport";
      zoom: number;
      panX: number;
      panY: number;
    };

export type WorkerResponse =
  | { type: "ready" }
  | { type: "processing"; active: boolean }
  | { type: "image-loaded"; width: number; height: number }
  | { type: "error"; message: string };
