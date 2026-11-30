export type StudioMode =
  | "paint-by-number"
  | "hex-mosaic"
  | "tri-mosaic"
  | "square-grid"
  | "diamond-grid"
  | "voronoi"
  | "cross-stitch"
  | "dot-to-dot"
  | "mystery-mosaic"
  | "sketch-sobel";

export interface ModeOption {
  id: StudioMode;
  label: string;
  summary: string;
}

export const STUDIO_MODES: ModeOption[] = [
  { id: "paint-by-number", label: "Paint by Number", summary: "Numbered color regions and clean outlines." },
  { id: "hex-mosaic", label: "Hex Mosaic", summary: "Six-sided honeycomb tiles with grid controls." },
  { id: "tri-mosaic", label: "Triangle Mosaic", summary: "Faceted low-poly triangles." },
  { id: "square-grid", label: "Square Grid", summary: "Pixel and artist square reference grid." },
  { id: "diamond-grid", label: "Diamond Grid", summary: "Angled diamond cells for geometric patterns." },
  { id: "voronoi", label: "Voronoi", summary: "Organic cell partitions with density control." },
  { id: "cross-stitch", label: "Cross-Stitch", summary: "AIDA cloth counts and DMC thread matching." },
  { id: "dot-to-dot", label: "Dot-to-Dot", summary: "Sequential numbered points along contours." },
  { id: "mystery-mosaic", label: "Mystery Mosaic", summary: "Hidden or scrambled cues revealed as you paint." },
  { id: "sketch-sobel", label: "BW Outlined", summary: "High-contrast black-and-white line sheets." },
];

export const PALETTE_THEMES = [
  "Photo Match",
  "Pastel",
  "Warm Earth",
  "Monochrome",
  "DMC Floss",
  "Vibrant Studio",
] as const;

export const AIDA_COUNTS = [11, 14, 16, 18, 22] as const;
