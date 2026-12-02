/// <reference lib="webworker" />

import init, {
  imgyne_init_panic_hook,
  imgyne_load_rgba,
  imgyne_set_mode,
  imgyne_set_palette_config,
  imgyne_apply_adjustments,
  imgyne_flood_fill,
  imgyne_render_preview_rgba,
} from "../wasm-pkg/imgyne_engine.js";
import type { StudioMode } from "../lib/presets";
import type { AdjustmentPayload, WorkerRequest, WorkerResponse } from "./protocol";

const STITCH_SYMBOLS = ["×", "+", "◆", "●", "▲", "■", "★", "✦", "◈", "❖", "⬟", "⬢"];

let wasmReady = false;
let offscreenCanvas: OffscreenCanvas | null = null;
let ctx2d: OffscreenCanvasRenderingContext2D | null = null;
let scratchCanvas: OffscreenCanvas | null = null;
let scratchCtx: OffscreenCanvasRenderingContext2D | null = null;
let imgWidth = 0;
let imgHeight = 0;
let currentMode: StudioMode = "paint-by-number";
let currentColors = 16;
let currentAdjustments: AdjustmentPayload = {
  brightness: 0,
  contrast: 1,
  saturation: 1,
  blurRadius: 1,
  minRegionArea: 24,
  cellSize: 18,
  outlineWidth: 1,
  edgeThreshold: 48,
  aidaCount: 14,
  showGrid: true,
  showLabels: true,
  labelScale: 1,
  mysteryConceal: true,
};
let zoom = 1;
let panX = 0;
let panY = 0;

function post(msg: WorkerResponse, transfer?: Transferable[]) {
  if (transfer && transfer.length > 0) {
    self.postMessage(msg, transfer);
  } else {
    self.postMessage(msg);
  }
}

function drawLabelsOverlay(
  targetCtx: OffscreenCanvasRenderingContext2D,
  drawX: number,
  drawY: number,
  drawW: number,
  drawH: number
) {
  if (!currentAdjustments.showLabels || currentMode === "sketch-sobel") return;

  const stepPx =
    currentMode === "cross-stitch"
      ? Math.max(10, (imgWidth / Math.max(8, currentAdjustments.aidaCount)) * (drawW / imgWidth))
      : Math.max(14, currentAdjustments.cellSize * (drawW / imgWidth));

  if (stepPx < 10) return;

  const fontSize = Math.max(9, Math.min(22, Math.round(stepPx * 0.45 * currentAdjustments.labelScale)));
  targetCtx.save();
  targetCtx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  targetCtx.textAlign = "center";
  targetCtx.textBaseline = "middle";
  targetCtx.lineWidth = Math.max(2, fontSize * 0.22);
  targetCtx.strokeStyle = "rgba(255, 255, 255, 0.88)";
  targetCtx.fillStyle = "rgba(15, 23, 42, 0.92)";

  const cols = Math.floor(drawW / stepPx);
  const rows = Math.floor(drawH / stepPx);
  const maxCells = 1800;
  const stride = Math.max(1, Math.ceil((cols * rows) / maxCells));

  let cellIdx = 0;
  for (let r = 0; r < rows; r += stride) {
    for (let c = 0; c < cols; c += stride) {
      cellIdx += 1;
      const lx = drawX + (c + 0.5) * stepPx;
      const ly = drawY + (r + 0.5) * stepPx;
      const tokenIndex = (cellIdx - 1) % Math.max(2, currentColors);
      const glyph =
        currentMode === "cross-stitch"
          ? STITCH_SYMBOLS[tokenIndex % STITCH_SYMBOLS.length]
          : String(tokenIndex + 1);

      targetCtx.strokeText(glyph, lx, ly);
      targetCtx.fillText(glyph, lx, ly);
    }
  }

  targetCtx.restore();
}

function renderToCanvas() {
  if (!wasmReady || !offscreenCanvas || !ctx2d || imgWidth === 0 || imgHeight === 0) {
    return;
  }

  const rgba = imgyne_render_preview_rgba();
  if (rgba.length === 0) return;

  if (!scratchCanvas || scratchCanvas.width !== imgWidth || scratchCanvas.height !== imgHeight) {
    scratchCanvas = new OffscreenCanvas(imgWidth, imgHeight);
    scratchCtx = scratchCanvas.getContext("2d");
  }
  if (!scratchCtx) return;

  const clamped = new Uint8ClampedArray(rgba);
  const imageData = new ImageData(clamped, imgWidth, imgHeight);
  scratchCtx.putImageData(imageData, 0, 0);

  const cw = offscreenCanvas.width;
  const ch = offscreenCanvas.height;
  ctx2d.save();
  ctx2d.clearRect(0, 0, cw, ch);

  const fitScale = Math.min(cw / imgWidth, ch / imgHeight) * 0.92;
  const totalScale = fitScale * zoom;
  const drawW = imgWidth * totalScale;
  const drawH = imgHeight * totalScale;
  const drawX = (cw - drawW) * 0.5 + panX;
  const drawY = (ch - drawH) * 0.5 + panY;

  ctx2d.imageSmoothingEnabled = currentMode !== "cross-stitch" && currentMode !== "square-grid";
  ctx2d.drawImage(scratchCanvas, drawX, drawY, drawW, drawH);
  drawLabelsOverlay(ctx2d, drawX, drawY, drawW, drawH);
  ctx2d.restore();
}

async function ensureWasm() {
  if (wasmReady) return;
  await init();
  imgyne_init_panic_hook();
  wasmReady = true;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;

  try {
    await ensureWasm();

    switch (data.type) {
      case "init": {
        offscreenCanvas = data.canvas;
        ctx2d = offscreenCanvas.getContext("2d");
        post({ type: "ready" });
        renderToCanvas();
        break;
      }
      case "load-image": {
        post({ type: "processing", active: true });
        imgWidth = data.width;
        imgHeight = data.height;
        zoom = 1;
        panX = 0;
        panY = 0;
        imgyne_load_rgba(imgWidth, imgHeight, new Uint8Array(data.rgbaBuffer));
        renderToCanvas();
        post({ type: "image-loaded", width: imgWidth, height: imgHeight });
        post({ type: "processing", active: false });
        break;
      }
      case "set-mode": {
        currentMode = data.mode;
        imgyne_set_mode(data.mode);
        renderToCanvas();
        break;
      }
      case "set-palette": {
        currentColors = data.colorCount;
        imgyne_set_palette_config(data.colorCount, data.activeColorIndex);
        renderToCanvas();
        break;
      }
      case "adjustments": {
        currentAdjustments = data.payload;
        const p = data.payload;
        imgyne_apply_adjustments(
          p.brightness,
          p.contrast,
          p.saturation,
          p.blurRadius,
          p.minRegionArea,
          p.cellSize,
          p.outlineWidth,
          p.edgeThreshold,
          p.aidaCount,
          p.showGrid,
          p.mysteryConceal
        );
        renderToCanvas();
        break;
      }
      case "tap-fill": {
        imgyne_flood_fill(data.x, data.y, data.colorIndex);
        renderToCanvas();
        break;
      }
      case "set-viewport": {
        zoom = data.zoom;
        panX = data.panX;
        panY = data.panY;
        renderToCanvas();
        break;
      }
    }
  } catch (error) {
    post({ type: "processing", active: false });
    post({
      type: "error",
      message: error instanceof Error ? error.message : "Worker processing error",
    });
  }
};
