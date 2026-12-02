import { useCallback, useEffect, useRef, useState } from "react";
import {
  Moon,
  Sun,
  MoreVertical,
  Download,
  Upload,
  ShieldCheck,
  Sparkles,
  HelpCircle,
  Sliders,
  FileImage,
  FileCode2,
  Printer,
  Undo2,
  Redo2,
  Tag,
} from "lucide-react";
import { STUDIO_MODES, PALETTE_THEMES, AIDA_COUNTS, type StudioMode } from "@/lib/presets";
import { pickImageFile, decodeFileToRgba } from "@/lib/filePicker";
import { exportSvgFromCanvas, exportRasterFromCanvas, exportPrintablePdfPages } from "@/lib/exporters";
import { useEngineWorker } from "@/hooks/useEngineWorker";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { CanvasStage } from "@/components/viewport/CanvasStage";
import { JsonLdSchema } from "@/components/seo/JsonLdSchema";
import { saveProjectRecord } from "@/store/indexedDbProjects";
import type { AdjustmentPayload } from "@/workers/protocol";

interface HistorySnapshot {
  mode: StudioMode;
  colorCount: number;
  activeColorIndex: number;
  adjustments: AdjustmentPayload;
}

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return true;
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<StudioMode>(() => {
    if (typeof window !== "undefined") {
      const m = new URLSearchParams(window.location.search).get("mode") as StudioMode | null;
      if (m && STUDIO_MODES.some((item) => item.id === m)) return m;
    }
    return "paint-by-number";
  });
  const [colorCount, setColorCount] = useState(16);
  const [activeColorIndex, setActiveColorIndex] = useState(1);
  const [themePreset, setThemePreset] = useState<string>(PALETTE_THEMES[0]);
  const [aidaCount, setAidaCount] = useState<number>(14);
  const [printPages, setPrintPages] = useState<2 | 3>(3);

  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(1);
  const [saturation, setSaturation] = useState(1);
  const [blurRadius, setBlurRadius] = useState(1);
  const [minRegionArea, setMinRegionArea] = useState(24);
  const [cellSize, setCellSize] = useState(18);
  const [outlineWidth, setOutlineWidth] = useState(1);
  const [edgeThreshold, setEdgeThreshold] = useState(48);
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [labelScale, setLabelScale] = useState(1);
  const [mysteryConceal, setMysteryConceal] = useState(true);

  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Undo / Redo history stack
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const rafRef = useRef<number | null>(null);

  const { isProcessing, imageLoaded, imageDimensions, postCommand } = useEngineWorker();
  const { canInstall, promptInstall } = usePwaInstall();

  const buildAdjustments = useCallback(
    (overrides?: Partial<AdjustmentPayload>): AdjustmentPayload => ({
      brightness: overrides?.brightness ?? brightness,
      contrast: overrides?.contrast ?? contrast,
      saturation: overrides?.saturation ?? saturation,
      blurRadius: overrides?.blurRadius ?? blurRadius,
      minRegionArea: overrides?.minRegionArea ?? minRegionArea,
      cellSize: overrides?.cellSize ?? cellSize,
      outlineWidth: overrides?.outlineWidth ?? outlineWidth,
      edgeThreshold: overrides?.edgeThreshold ?? edgeThreshold,
      aidaCount: overrides?.aidaCount ?? aidaCount,
      showGrid: overrides?.showGrid ?? showGrid,
      showLabels: overrides?.showLabels ?? showLabels,
      labelScale: overrides?.labelScale ?? labelScale,
      mysteryConceal: overrides?.mysteryConceal ?? mysteryConceal,
    }),
    [
      brightness,
      contrast,
      saturation,
      blurRadius,
      minRegionArea,
      cellSize,
      outlineWidth,
      edgeThreshold,
      aidaCount,
      showGrid,
      showLabels,
      labelScale,
      mysteryConceal,
    ]
  );

  const recordSnapshot = useCallback(
    (nextMode = mode, nextColors = colorCount, nextActive = activeColorIndex, nextAdj = buildAdjustments()) => {
      setUndoStack((prev) => [
        ...prev.slice(-29),
        {
          mode: nextMode,
          colorCount: nextColors,
          activeColorIndex: nextActive,
          adjustments: nextAdj,
        },
      ]);
      setRedoStack([]);
    },
    [mode, colorCount, activeColorIndex, buildAdjustments]
  );

  const scheduleAdjustments = useCallback(
    (overrides?: Partial<AdjustmentPayload>, commitUndo = false) => {
      const payload = buildAdjustments(overrides);
      if (commitUndo) {
        recordSnapshot(mode, colorCount, activeColorIndex, payload);
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        postCommand({ type: "adjustments", payload });
      });
    },
    [buildAdjustments, recordSnapshot, mode, colorCount, activeColorIndex, postCommand]
  );

  const applySnapshotToEngine = useCallback(
    (snap: HistorySnapshot) => {
      setMode(snap.mode);
      setColorCount(snap.colorCount);
      setActiveColorIndex(snap.activeColorIndex);
      setBrightness(snap.adjustments.brightness);
      setContrast(snap.adjustments.contrast);
      setSaturation(snap.adjustments.saturation);
      setBlurRadius(snap.adjustments.blurRadius);
      setMinRegionArea(snap.adjustments.minRegionArea);
      setCellSize(snap.adjustments.cellSize);
      setOutlineWidth(snap.adjustments.outlineWidth);
      setEdgeThreshold(snap.adjustments.edgeThreshold);
      setAidaCount(snap.adjustments.aidaCount);
      setShowGrid(snap.adjustments.showGrid);
      setShowLabels(snap.adjustments.showLabels);
      setLabelScale(snap.adjustments.labelScale);
      setMysteryConceal(snap.adjustments.mysteryConceal);

      postCommand({ type: "set-mode", mode: snap.mode });
      postCommand({
        type: "set-palette",
        colorCount: snap.colorCount,
        activeColorIndex: snap.activeColorIndex,
      });
      postCommand({ type: "adjustments", payload: snap.adjustments });
    },
    [postCommand]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const currentSnap: HistorySnapshot = {
      mode,
      colorCount,
      activeColorIndex,
      adjustments: buildAdjustments(),
    };
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-29), currentSnap]);
    applySnapshotToEngine(previous);
  }, [undoStack, mode, colorCount, activeColorIndex, buildAdjustments, applySnapshotToEngine]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const currentSnap: HistorySnapshot = {
      mode,
      colorCount,
      activeColorIndex,
      adjustments: buildAdjustments(),
    };
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-29), currentSnap]);
    applySnapshotToEngine(next);
  }, [redoStack, mode, colorCount, activeColorIndex, buildAdjustments, applySnapshotToEngine]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [darkMode]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleCanvasReady = useCallback(
    (offscreen: OffscreenCanvas) => {
      postCommand({ type: "init", canvas: offscreen }, [offscreen]);
      postCommand({ type: "set-mode", mode });
      postCommand({ type: "set-palette", colorCount, activeColorIndex });
      postCommand({ type: "adjustments", payload: buildAdjustments() });
    },
    [postCommand, mode, colorCount, activeColorIndex, buildAdjustments]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      try {
        setStatusNotice(null);
        recordSnapshot();
        const { width, height, rgba } = await decodeFileToRgba(file);
        const buffer = rgba.slice().buffer;
        postCommand(
          {
            type: "load-image",
            width,
            height,
            rgbaBuffer: buffer,
          },
          [buffer]
        );
        postCommand({ type: "set-mode", mode });
        postCommand({ type: "set-palette", colorCount, activeColorIndex });
        postCommand({ type: "adjustments", payload: buildAdjustments() });

        await saveProjectRecord({
          id: `${file.name}-${file.lastModified}`,
          name: file.name,
          updatedAt: Date.now(),
          mode,
        });
        setStatusNotice(`Loaded "${file.name}" (${width}x${height}px) locally.`);
      } catch (err) {
        setStatusNotice(err instanceof Error ? err.message : "Failed to load image.");
      }
    },
    [mode, colorCount, activeColorIndex, postCommand, buildAdjustments, recordSnapshot]
  );

  const handleOpenPicker = useCallback(async () => {
    const file = await pickImageFile();
    if (file) {
      await handleFileSelected(file);
    }
  }, [handleFileSelected]);

  const handleModeChange = (nextMode: StudioMode) => {
    recordSnapshot(nextMode, colorCount, activeColorIndex, buildAdjustments());
    setMode(nextMode);
    postCommand({ type: "set-mode", mode: nextMode });
  };

  const handleColorCountChange = (nextCount: number) => {
    const nextActive = Math.min(activeColorIndex, nextCount);
    recordSnapshot(mode, nextCount, nextActive, buildAdjustments());
    setColorCount(nextCount);
    setActiveColorIndex(nextActive);
    postCommand({ type: "set-palette", colorCount: nextCount, activeColorIndex: nextActive });
  };

  const handleActiveColorChange = (nextIdx: number) => {
    const clamped = Math.max(1, Math.min(colorCount, nextIdx));
    setActiveColorIndex(clamped);
    postCommand({ type: "set-palette", colorCount, activeColorIndex: clamped });
  };

  const handleViewportChange = useCallback(
    (nextZoom: number, nextPanX: number, nextPanY: number) => {
      setZoom(nextZoom);
      setPanX(nextPanX);
      setPanY(nextPanY);
      postCommand({
        type: "set-viewport",
        zoom: nextZoom,
        panX: nextPanX,
        panY: nextPanY,
      });
    },
    [postCommand]
  );

  const handleCanvasTap = useCallback(
    (normX: number, normY: number) => {
      if (!imageDimensions.width || !imageDimensions.height) return;
      recordSnapshot();
      const px = Math.floor(normX * imageDimensions.width);
      const py = Math.floor(normY * imageDimensions.height);
      postCommand({
        type: "tap-fill",
        x: px,
        y: py,
        colorIndex: activeColorIndex,
      });
    },
    [imageDimensions, postCommand, activeColorIndex, recordSnapshot]
  );

  const scrollToLabelledSection = (label: string) => {
    setMenuOpen(false);
    const el = document.querySelector(`[aria-label="${label}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const getStageCanvas = (): HTMLCanvasElement | null =>
    document.querySelector('[aria-label="Live Preview Stage"] canvas');

  const handleExport = (kind: "svg" | "png" | "print") => {
    const canvas = getStageCanvas();
    if (!canvas) return;
    if (kind === "svg") exportSvgFromCanvas(canvas, `imgyne-${mode}.svg`);
    else if (kind === "png") exportRasterFromCanvas(canvas, "image/png", 2, `imgyne-${mode}-2x.png`);
    else exportPrintablePdfPages(canvas, printPages, mode, `imgyne-${mode}.pdf`);
  };

  const activeModeObj = STUDIO_MODES.find((m) => m.id === mode);

  return (
    <div className="min-h-screen flex flex-col">
      <JsonLdSchema />

      <header
        aria-label="Site Header"
        className="sticky top-0 z-40 glass-panel border-b px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/favicon-32x32.png"
            alt="Imgyne logo"
            loading="eager"
            decoding="async"
            className="h-7 w-7 rounded-lg shrink-0"
          />
          <span className="text-base sm:text-lg font-bold tracking-tight truncate">
            Imgyne | Image Processing Engine - Client-side
          </span>
          <span className="hidden xl:inline-flex items-center rounded-full bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-600 dark:text-sky-400">
            Client-Side Compute
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canInstall && (
            <button
              type="button"
              onClick={promptInstall}
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          )}

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/60 dark:border-slate-700/70 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Section Navigation Menu"
              aria-expanded={menuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/60 dark:border-slate-700/70 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Jump to Sections"
                className="absolute right-0 mt-2 w-56 rounded-2xl glass-panel p-1.5 shadow-xl z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => scrollToLabelledSection("Studio Workspace")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-sky-500/10"
                >
                  <Sliders className="h-4 w-4 text-sky-500" />
                  Studio &amp; Preview
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => scrollToLabelledSection("Features and Information")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-sky-500/10"
                >
                  <Sparkles className="h-4 w-4 text-sky-500" />
                  Features &amp; Info
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => scrollToLabelledSection("Frequently Asked Questions")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-sky-500/10"
                >
                  <HelpCircle className="h-4 w-4 text-sky-500" />
                  FAQs
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => scrollToLabelledSection("Site Footer")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-sky-500/10"
                >
                  <ShieldCheck className="h-4 w-4 text-sky-500" />
                  Privacy &amp; Footer
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section aria-label="Studio Workspace" className="mx-auto max-w-7xl px-4 py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Imgyne | Image Processing Engine - Client-side
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {activeModeObj?.summary} Runs locally in your browser via WebAssembly and Web Workers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                aria-label="Undo"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300/70 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <Undo2 className="h-4 w-4" />
                Undo ({undoStack.length})
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label="Redo"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300/70 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <Redo2 className="h-4 w-4" />
                Redo ({redoStack.length})
              </button>
              <button
                type="button"
                onClick={handleOpenPicker}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 transition-colors"
              >
                <Upload className="h-4 w-4" />
                Open Image
              </button>
              <button
                type="button"
                disabled={!imageLoaded}
                onClick={() => handleExport("png")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/70 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <FileImage className="h-4 w-4" />
                2x PNG
              </button>
              <button
                type="button"
                disabled={!imageLoaded}
                onClick={() => handleExport("svg")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/70 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <FileCode2 className="h-4 w-4" />
                SVG
              </button>
              <button
                type="button"
                disabled={!imageLoaded}
                onClick={() => handleExport("print")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/70 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <Printer className="h-4 w-4" />
                {printPages}-Page Kit
              </button>
            </div>
          </div>

          {statusNotice && (
            <div className="mb-4 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs sm:text-sm">
              {statusNotice}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside
              aria-label="Adjustments and Options"
              className="order-2 lg:order-1 lg:col-span-5 glass-panel rounded-2xl p-4 sm:p-5 space-y-5"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Pattern Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {STUDIO_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleModeChange(m.id)}
                      className={`rounded-xl px-3 py-2 text-left text-xs font-medium border transition-colors ${
                        mode === m.id
                          ? "border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          : "border-slate-300/60 dark:border-slate-700/70 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="color-count" className="block text-xs font-medium mb-1">
                    Colors: {colorCount}
                  </label>
                  <input
                    id="color-count"
                    type="range"
                    min={2}
                    max={64}
                    value={colorCount}
                    onChange={(e) => handleColorCountChange(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>
                <div>
                  <label htmlFor="palette-theme" className="block text-xs font-medium mb-1">
                    Palette Preset
                  </label>
                  <select
                    id="palette-theme"
                    value={themePreset}
                    onChange={(e) => setThemePreset(e.target.value)}
                    className="w-full rounded-xl border border-slate-300/70 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
                  >
                    {PALETTE_THEMES.map((t) => (
                      <option key={t} value={t} className="bg-slate-900 text-white">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {mode === "cross-stitch" && (
                  <div>
                    <label htmlFor="aida-count" className="block text-xs font-medium mb-1">
                      AIDA Cloth Count
                    </label>
                    <select
                      id="aida-count"
                      value={aidaCount}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setAidaCount(val);
                        scheduleAdjustments({ aidaCount: val }, true);
                      }}
                      className="w-full rounded-xl border border-slate-300/70 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
                    >
                      {AIDA_COUNTS.map((c) => (
                        <option key={c} value={c} className="bg-slate-900 text-white">
                          {c}-Count AIDA
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="print-layout" className="block text-xs font-medium mb-1">
                    Printable Sheet Layout
                  </label>
                  <select
                    id="print-layout"
                    value={printPages}
                    onChange={(e) => setPrintPages(Number(e.target.value) as 2 | 3)}
                    className="w-full rounded-xl border border-slate-300/70 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
                  >
                    <option value={2} className="bg-slate-900 text-white">
                      2-Page (Worksheet + Key)
                    </option>
                    <option value={3} className="bg-slate-900 text-white">
                      3-Page (+ Solution Guide)
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-300/50 dark:border-slate-700/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Image, Label &amp; Mode Adjustments
                </p>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Cell / Tile Size</span>
                    <span>{cellSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={80}
                    step={2}
                    value={cellSize}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCellSize(val);
                      scheduleAdjustments({ cellSize: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Number / Symbol Scale</span>
                    <span>{labelScale.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.1}
                    value={labelScale}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setLabelScale(val);
                      scheduleAdjustments({ labelScale: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Outline / Border Thickness</span>
                    <span>{outlineWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={1}
                    value={outlineWidth}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setOutlineWidth(val);
                      scheduleAdjustments({ outlineWidth: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Edge / Dot Sensitivity</span>
                    <span>{edgeThreshold}</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={220}
                    step={4}
                    value={edgeThreshold}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setEdgeThreshold(val);
                      scheduleAdjustments({ edgeThreshold: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Brightness</span>
                    <span>{brightness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={-0.5}
                    max={0.5}
                    step={0.02}
                    value={brightness}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBrightness(val);
                      scheduleAdjustments({ brightness: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Contrast</span>
                    <span>{contrast.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.8}
                    step={0.02}
                    value={contrast}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setContrast(val);
                      scheduleAdjustments({ contrast: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Saturation</span>
                    <span>{saturation.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={saturation}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSaturation(val);
                      scheduleAdjustments({ saturation: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Smoothing Blur Radius</span>
                    <span>{blurRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={blurRadius}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBlurRadius(val);
                      scheduleAdjustments({ blurRadius: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Minimum Region Area</span>
                    <span>{minRegionArea}px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={200}
                    step={4}
                    value={minRegionArea}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setMinRegionArea(val);
                      scheduleAdjustments({ minRegionArea: val });
                    }}
                    onPointerUp={() => scheduleAdjustments({}, true)}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGrid}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowGrid(checked);
                        scheduleAdjustments({ showGrid: checked }, true);
                      }}
                      className="rounded accent-sky-600"
                    />
                    <span>Show Grid / Outlines</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showLabels}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowLabels(checked);
                        scheduleAdjustments({ showLabels: checked }, true);
                      }}
                      className="rounded accent-sky-600"
                    />
                    <Tag className="h-3.5 w-3.5 text-sky-500" />
                    <span>Numbers &amp; Symbols</span>
                  </label>

                  {mode === "mystery-mosaic" && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mysteryConceal}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setMysteryConceal(checked);
                          scheduleAdjustments({ mysteryConceal: checked }, true);
                        }}
                        className="rounded accent-sky-600"
                      />
                      <span>Conceal Unfilled Clues</span>
                    </label>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-300/50 dark:border-slate-700/60 flex items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2">
                  <span>Active Swatch #</span>
                  <input
                    type="number"
                    min={1}
                    max={colorCount}
                    value={activeColorIndex}
                    onChange={(e) => handleActiveColorChange(Number(e.target.value) || 1)}
                    className="w-16 rounded-lg border border-slate-300/70 dark:border-slate-700 bg-transparent px-2 py-1"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleViewportChange(1, 0, 0)}
                  className="rounded-lg border border-slate-300/70 dark:border-slate-700 px-3 py-1 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                >
                  Reset View ({Math.round(zoom * 100)}%)
                </button>
              </div>
            </aside>

            <div
              aria-label="Live Preview Stage"
              className="order-1 lg:order-2 lg:col-span-7 glass-panel rounded-2xl p-3 sm:p-4 space-y-3"
            >
              <CanvasStage
                hasImage={imageLoaded}
                isProcessing={isProcessing}
                zoom={zoom}
                panX={panX}
                panY={panY}
                onViewportChange={handleViewportChange}
                onCanvasReady={handleCanvasReady}
                onFileSelected={handleFileSelected}
                onCanvasTap={handleCanvasTap}
              />

              {!imageLoaded && !isProcessing ? (
                <div className="grid grid-cols-3 gap-2">
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    Mode: <strong className="text-slate-900 dark:text-slate-100">{mode}</strong>
                  </span>
                  <span>
                    Dimensions:{" "}
                    {imageDimensions.width > 0
                      ? `${imageDimensions.width} x ${imageDimensions.height}`
                      : "Waiting for image"}
                  </span>
                  <span>Zoom: {Math.round(zoom * 100)}%</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section
          aria-label="Features and Information"
          className="mx-auto max-w-7xl px-4 py-10 border-t border-slate-200/70 dark:border-slate-800/80"
        >
          <h2 className="text-xl font-bold mb-4">Features, Craft Workflows &amp; Engine Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <article className="glass-panel rounded-2xl p-5">
              <h3 className="font-semibold text-base">Number &amp; Stitch Symbol Labels</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Display region numbers across paint-by-number and grid worksheets or cross-stitch symbols over AIDA cells, with adjustable label scale and halo contrast.
              </p>
            </article>
            <article className="glass-panel rounded-2xl p-5">
              <h3 className="font-semibold text-base">Undo &amp; Redo History</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Step backward or forward through edits with Undo and Redo buttons or Ctrl+Z / Ctrl+Y shortcuts as you adjust parameters or fill regions.
              </p>
            </article>
            <article className="glass-panel rounded-2xl p-5">
              <h3 className="font-semibold text-base">Frame-Coalesced Performance</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Coalesces slider updates to animation frames and reuses worker canvas buffers so interactions remain responsive and Lighthouse performance stays healthy.
              </p>
            </article>
          </div>
        </section>

        <section
          aria-label="Frequently Asked Questions"
          className="mx-auto max-w-7xl px-4 py-10 border-t border-slate-200/70 dark:border-slate-800/80"
        >
          <h2 className="text-xl font-bold mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            <details className="glass-panel rounded-2xl p-4">
              <summary className="font-medium cursor-pointer">
                How do Undo and Redo work in Imgyne?
              </summary>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Mode changes, color count updates, tap fills, and committed slider adjustments are recorded in a history stack so you can press Undo or Redo (or Ctrl+Z / Ctrl+Y).
              </p>
            </details>
            <details className="glass-panel rounded-2xl p-4">
              <summary className="font-medium cursor-pointer">
                Can I toggle numbers and cross-stitch symbols on or off?
              </summary>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Yes. Use the Numbers &amp; Symbols toggle and Number / Symbol Scale slider to show or resize region numbers and stitch symbols on the canvas.
              </p>
            </details>
            <details className="glass-panel rounded-2xl p-4">
              <summary className="font-medium cursor-pointer">
                What should I check if Lighthouse still reports a performance item?
              </summary>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Check the specific Lighthouse metric (LCP, TBT, or Unused JS/CSS) on a production build with `npm run preview` and verify that large assets and fonts are compressed and cached properly.
              </p>
            </details>
          </div>
        </section>
      </main>

      <footer
        aria-label="Site Footer"
        className="glass-panel border-t px-4 py-5 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400"
      >
        <p>©Imgyne 2026. From Raiy1</p>
      </footer>
    </div>
  );
}

export default App;
