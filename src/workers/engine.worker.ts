/// <reference lib="webworker" />

import init, {
  initThreadPool,
  imgyne_init_panic_hook,
  imgyne_load_rgba,
  imgyne_set_mode,
  imgyne_apply_adjustments,
  imgyne_flood_fill,
  imgyne_render_preview_rgba,
} from "../wasm-pkg/imgyne_engine.js";
import type { WorkerRequest, WorkerResponse } from "./protocol";

let wasmReady = false;
let offscreenCanvas: OffscreenCanvas | null = null;
let ctx2d: OffscreenCanvasRenderingContext2D | null = null;
let imgWidth = 0;
let imgHeight = 0;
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

function renderToCanvas() {
  if (!wasmReady || !offscreenCanvas || !ctx2d || imgWidth === 0 || imgHeight === 0) {
    return;
  }

  const rgba = imgyne_render_preview_rgba();
  if (rgba.length === 0) return;

  const tempCanvas = new OffscreenCanvas(imgWidth, imgHeight);
  const tempCtx = tempCanvas.getContext("2d");
  if (!tempCtx) return;

  const clamped = new Uint8ClampedArray(rgba);
  const imageData = new ImageData(clamped, imgWidth, imgHeight);
  tempCtx.putImageData(imageData, 0, 0);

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

  ctx2d.drawImage(tempCanvas, drawX, drawY, drawW, drawH);
  ctx2d.restore();
}

async function ensureWasm() {
  if (wasmReady) return;
  await init();
  imgyne_init_panic_hook();
  if (self.crossOriginIsolated) {
    await initThreadPool(navigator.hardwareConcurrency || 4);
  }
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
        post({ type: "processing", active: true });
        imgyne_set_mode(data.mode);
        renderToCanvas();
        post({ type: "processing", active: false });
        break;
      }
      case "adjustments": {
        const p = data.payload;
        imgyne_apply_adjustments(
          p.brightness,
          p.contrast,
          p.saturation,
          p.blurRadius,
          p.minRegionArea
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
