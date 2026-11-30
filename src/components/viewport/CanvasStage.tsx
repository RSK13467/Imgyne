import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCanvasGestures } from "@/hooks/useCanvasGestures";

interface CanvasStageProps {
  hasImage: boolean;
  isProcessing: boolean;
  zoom: number;
  panX: number;
  panY: number;
  onViewportChange: (zoom: number, panX: number, panY: number) => void;
  onCanvasReady: (offscreen: OffscreenCanvas) => void;
  onFileSelected: (file: File) => void;
  onCanvasTap: (normX: number, normY: number) => void;
}

export function CanvasStage({
  hasImage,
  isProcessing,
  zoom,
  panX,
  panY,
  onViewportChange,
  onCanvasReady,
  onFileSelected,
  onCanvasTap,
}: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transferredRef = useRef(false);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || transferredRef.current) return;

    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(240, Math.floor(rect.height * dpr));

    if (typeof canvas.transferControlToOffscreen === "function") {
      const offscreen = canvas.transferControlToOffscreen();
      transferredRef.current = true;
      onCanvasReady(offscreen);
    }
  }, [onCanvasReady]);

  const gestures = useCanvasGestures({
    getZoom: () => zoom,
    getPan: () => ({ x: panX, y: panY }),
    onViewportChange,
  });

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasImage || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    onCanvasTap(nx, ny);
  };

  return (
    <div
      ref={containerRef}
      onWheel={gestures.handleWheel}
      onPointerDown={gestures.handlePointerDown}
      onPointerMove={gestures.handlePointerMove}
      onPointerUp={gestures.handlePointerUp}
      onClick={handleClick}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith("image/")) {
          onFileSelected(file);
        }
      }}
      className={cn(
        "preview-stage-area relative overflow-hidden rounded-2xl border select-none touch-none transition-colors",
        dragActive
          ? "border-sky-500 bg-sky-500/10"
          : "border-slate-300/70 dark:border-slate-700/70 bg-slate-100/70 dark:bg-slate-900/70"
      )}
    >
      <canvas
        ref={canvasRef}
        className={cn("h-full w-full block", !hasImage && "opacity-0 pointer-events-none")}
      />

      {!hasImage && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <div className="mb-3 rounded-2xl bg-sky-500/15 p-4 text-sky-600 dark:text-sky-400">
            <ImagePlus className="h-8 w-8" />
          </div>
          <p className="text-base font-semibold">Drag and Drop or choose your image</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
            Supports PNG, JPEG, and WebP. Processed locally in your browser without uploading files.
          </p>
          <label className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 transition-colors">
            Choose Image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFileSelected(f);
              }}
            />
          </label>
        </div>
      )}

      {isProcessing && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/35 backdrop-blur-[2px]"
        >
          <Loader2 className="h-9 w-9 animate-spin text-sky-400" />
          <span className="mt-2 rounded-full bg-slate-900/85 px-3 py-1 text-xs font-medium text-white">
            Processing image locally...
          </span>
        </div>
      )}
    </div>
  );
}
