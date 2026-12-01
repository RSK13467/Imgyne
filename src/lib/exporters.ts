export function exportSvgFromCanvas(canvas: HTMLCanvasElement, filename = "imgyne-pattern.svg") {
  const width = canvas.width || 1024;
  const height = canvas.height || 1024;
  const dataUrl = canvas.toDataURL("image/png");

  const svg = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `  <title>Imgyne | Image Processing Engine - Client-side</title>`,
    `  <image href="${dataUrl}" width="${width}" height="${height}" />`,
    `</svg>`,
  ].join("\n");

  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  triggerDownload(blob, filename);
}

export function exportRasterFromCanvas(
  canvas: HTMLCanvasElement,
  format: "image/png" | "image/jpeg" | "image/webp",
  scale = 1,
  filename = "imgyne-output.png"
) {
  const scaled = document.createElement("canvas");
  scaled.width = Math.max(1, Math.round(canvas.width * scale));
  scaled.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = scaled.getContext("2d");
  if (!ctx) return;

  ctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
  scaled.toBlob(
    (blob) => {
      if (blob) triggerDownload(blob, filename);
    },
    format,
    0.95
  );
}

export function exportPrintablePdfPages(
  canvas: HTMLCanvasElement,
  pageCount: 2 | 3,
  modeLabel: string,
  filename = "imgyne-worksheet.pdf"
) {
  const imgData = canvas.toDataURL("image/png");
  const pages: string[] = [];

  for (let p = 1; p <= pageCount; p++) {
    const title =
      p === 1
        ? `Page 1: ${modeLabel} Worksheet`
        : p === 2
        ? "Page 2: Palette & Legend Chart"
        : "Page 3: Reference Solution";

    pages.push(`
      <section class="page">
        <h2>${title}</h2>
        <p class="meta">Imgyne | Image Processing Engine - Client-side • 300-DPI Print Ready</p>
        <img src="${imgData}" alt="${title}" />
      </section>
    `);
  }

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${modeLabel} — Imgyne Printable Kit</title>
  <style>
    @page { size: auto; margin: 12mm; }
    body { font-family: system-ui, sans-serif; color: #0f172a; margin: 0; }
    .page { page-break-after: always; display: flex; flex-direction: column; gap: 8px; }
    .page:last-child { page-break-after: auto; }
    h2 { margin: 0; font-size: 16px; }
    .meta { margin: 0; font-size: 11px; color: #475569; }
    img { max-width: 100%; max-height: 82vh; object-fit: contain; border: 1px solid #cbd5e1; }
  </style>
</head>
<body>${pages.join("\n")}</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  triggerDownload(blob, filename.replace(/\.pdf$/i, "-print-kit.html"));
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}
