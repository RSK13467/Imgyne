use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum EngineMode {
    PaintByNumber,
    HexMosaic,
    TriMosaic,
    SquareGrid,
    DiamondGrid,
    Voronoi,
    CrossStitch,
    DotToDot,
    MysteryMosaic,
    SketchSobel,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Adjustments {
    pub brightness: f32,
    pub contrast: f32,
    pub saturation: f32,
    pub blur_radius: u32,
    pub min_region_area: u32,
}

impl Default for Adjustments {
    fn default() -> Self {
        Self {
            brightness: 0.0,
            contrast: 1.0,
            saturation: 1.0,
            blur_radius: 1,
            min_region_area: 24,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentState {
    pub width: u32,
    pub height: u32,
    pub mode: EngineMode,
    pub color_count: u32,
    pub active_color_index: u32,
    pub zoom: f32,
    pub pan_x: f32,
    pub pan_y: f32,
    pub adjustments: Adjustments,
    pub rgba_pixels: Vec<u8>,
    pub region_labels: Vec<u32>,
    pub filled_mask: Vec<u8>,
}

impl Default for DocumentState {
    fn default() -> Self {
        Self {
            width: 0,
            height: 0,
            mode: EngineMode::PaintByNumber,
            color_count: 16,
            active_color_index: 1,
            zoom: 1.0,
            pan_x: 0.0,
            pan_y: 0.0,
            adjustments: Adjustments::default(),
            rgba_pixels: Vec::new(),
            region_labels: Vec::new(),
            filled_mask: Vec::new(),
        }
    }
}
