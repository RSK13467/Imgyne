import { useCallback, useEffect, useState } from "react";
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
} from "lucide-react";
import { STUDIO_MODES, PALETTE_THEMES, AIDA_COUNTS, type StudioMode } from "@/lib/presets";
import { pickImageFile, decodeFileToRgba } from "@/lib/filePicker";
import { useEngineWorker } from "@/hooks/useEngineWorker";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { CanvasStage } from "@/components/viewport/CanvasStage";
import { JsonLdSchema } from "@/components/seo/JsonLdSchema";
import { saveProjectRecord } from "@/store/indexedDbProjects";

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return true;
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<StudioMode>("paint-by-number");
  const [colorCount, setColorCount] = useState(16);
  const [activeColorIndex, setActiveColorIndex] = useState(1);
  const [themePreset, setThemePreset] = useState<string>(PALETTE_THEMES[0]);
  const [aidaCount, setAidaCount] = useState<number>(14);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(1);
  const [saturation, setSaturation] = useState(1);
  const [blurRadius, setBlurRadius] = useState(1);
  const [minRegionArea, setMinRegionArea] = useState(24);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const { isProcessing, imageLoaded, imageDimensions, postCommand } = useEngineWorker();
  const { canInstall, promptInstall } = usePwaInstall();

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [darkMode]);

  const handleCanvasReady = useCallback(
    (offscreen: OffscreenCanvas) => {
      postCommand({ type: "init", canvas: offscreen }, [offscreen]);
    },
    [postCommand]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      try {
        setStatusNotice(null);
        const { width, height, rgba } = await decodeFileToRgba(file);
        const buffer = rgba.buffer.slice(0);
        postCommand(
          {
            type: "load-image",
            width,
            height,
            rgbaBuffer: buffer,
          },
          [buffer]
        );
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
    [mode, postCommand]
  );

  const handleOpenPicker = useCallback(async () => {
    const file = await pickImageFile();
    if (file) {
      await handleFileSelected(file);
    }
  }, [handleFileSelected]);

  const handleModeChange = (nextMode: StudioMode) => {
    setMode(nextMode);
    postCommand({ type: "set-mode", mode: nextMode });
  };

  const applyCurrentAdjustments = (
    nextB = brightness,
    nextC = contrast,
    nextS = saturation,
    nextBlur = blurRadius,
    nextArea = minRegionArea
  ) => {
    postCommand({
      type: "adjustments",
      payload: {
        brightness: nextB,
        contrast: nextC,
        saturation: nextS,
        blurRadius: nextBlur,
        minRegionArea: nextArea,
      },
    });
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
      const px = Math.floor(normX * imageDimensions.width);
      const py = Math.floor(normY * imageDimensions.height);
      postCommand({
        type: "tap-fill",
        x: px,
        y: py,
        colorIndex: activeColorIndex,
      });
    },
    [imageDimensions, postCommand, activeColorIndex]
  );

  const scrollToLabelledSection = (label: string) => {
    setMenuOpen(false);
    const el = document.querySelector(`[aria-label="${label}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <JsonLdSchema />

      {/* Header */}
      <header
        aria-label="Site Header"
        className="sticky top-0 z-40 glass-panel border-b px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/favicon-32x32.png"
            alt="Imgyne logo"
            className="h-7 w-7 rounded-lg shrink-0"
          />
          <span className="text-lg font-bold tracking-tight truncate">Imgyne</span>
          <span className="hidden sm:inline-flex items-center rounded-full bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-600 dark:text-sky-400">
            100% Client-Side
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

          {/* Device-optimized Dark / Light Mode button next to 3-dot menu */}
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/60 dark:border-slate-700/70 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
          </button>

          {/* 3-dot menu button scrolling to aria-labelled sections */}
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
                className="absolute right-0 mt-2 w-52 rounded-2xl glass-panel p-1.5 shadow-xl z-50"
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

      {/* Main Studio Workspace: Desktop = Left Controls / Right Preview; Mobile = Stacked Preview Above Controls */}
      <main className="flex-1">
        <section
          aria-label="Studio Workspace"
          className="mx-auto max-w-7xl px-4 py-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Pattern, Mosaic &amp; Line-Art Studio
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Build paint-by-number templates, grid mosaics, cross-stitch charts, dot-to-dots, and sketches locally.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenPicker}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 transition-colors"
            >
              <Upload className="h-4 w-4" />
              Open Image
            </button>
          </div>

          {statusNotice && (
            <div className="mb-4 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs sm:text-sm">
              {statusNotice}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Adjustments & Options: Left on Desktop (lg:order-1), Below Preview on Mobile (order-2) */}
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
                    min={4}
                    max={32}
                    value={colorCount}
                    onChange={(e) => setColorCount(Number(e.target.value))}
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

              {mode === "cross-stitch" && (
                <div>
                  <label htmlFor="aida-count" className="block text-xs font-medium mb-1">
                    AIDA Cloth Count
                  </label>
                  <select
                    id="aida-count"
                    value={aidaCount}
                    onChange={(e) => setAidaCount(Number(e.target.value))}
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

              <div className="space-y-3 pt-2 border-t border-slate-300/50 dark:border-slate-700/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Image Adjustments
                </p>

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
                      applyCurrentAdjustments(val, contrast, saturation, blurRadius, minRegionArea);
                    }}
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
                      applyCurrentAdjustments(brightness, val, saturation, blurRadius, minRegionArea);
                    }}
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
                      applyCurrentAdjustments(brightness, contrast, val, blurRadius, minRegionArea);
                    }}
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
                      applyCurrentAdjustments(brightness, contrast, saturation, val, minRegionArea);
                    }}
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
                      applyCurrentAdjustments(brightness, contrast, saturation, blurRadius, val);
                    }}
                    className="w-full accent-sky-600"
                  />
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
                    onChange={(e) => setActiveColorIndex(Math.max(1, Number(e.target.value) || 1))}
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

            {/* Preview Stage: Right on Desktop (lg:order-2), Top on Mobile (order-1) */}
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

        {/* Features and Information */}
        <section
          aria-label="Features and Information"
          className="mx-auto max-w-7xl px-4 py-10 border-t border-slate-200/70 dark:border-slate-800/80"
        >
          <h2 className="text-xl font-bold mb-4">Features &amp; Craft Workflows</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="glass-panel rounded-2xl p-5">
              <h3 className="font-semibold text-base">Paint-by-Number &amp; Line Art</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Convert everyday photos into numbered color worksheets, mystery mosaics, dot-to-dot sheets, or high-contrast black-and-white outlines.
              </p>
            </article>
            <article className="glass-panel rounded-2xl p-5">
              <h3 className="font-semibold text-base">Geometric Grids &amp; Cross-Stitch</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Work with hexagonal, triangular, square, diamond, and Voronoi layouts alongside AIDA cloth counts and DMC thread matching.
              </p>
            </article>
            <article className="glass-panel rounded-2xl p-5">
              <h3 className="font-semibold text-base">Local Privacy &amp; Offline Ready</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Your images stay on your device. Once cached as a Progressive Web App, Imgyne opens and runs without requiring a constant connection.
              </p>
            </article>
          </div>
        </section>

        {/* FAQs */}
        <section
          aria-label="Frequently Asked Questions"
          className="mx-auto max-w-7xl px-4 py-10 border-t border-slate-200/70 dark:border-slate-800/80"
        >
          <h2 className="text-xl font-bold mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            <details className="glass-panel rounded-2xl p-4">
              <summary className="font-medium cursor-pointer">
                Are my uploaded photos sent to a remote server?
              </summary>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                No. Image decoding, filtering, and pattern generation run locally in your browser.
              </p>
            </details>
            <details className="glass-panel rounded-2xl p-4">
              <summary className="font-medium cursor-pointer">
                Can I install Imgyne on mobile or desktop?
              </summary>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Yes. Use the Install App prompt when available or add Imgyne to your home screen from your browser menu to use it as a standalone PWA.
              </p>
            </details>
            <details className="glass-panel rounded-2xl p-4">
              <summary className="font-medium cursor-pointer">
                Why does the preview frame stay a fixed size on screen?
              </summary>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                A fixed stage area per screen size prevents oversized or narrow images from pushing controls off-screen or breaking mobile and desktop layouts.
              </p>
            </details>
          </div>
        </section>
      </main>

      {/* Footer */}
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
