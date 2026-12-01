pub mod ffi_zig;
pub mod state;

use rayon::prelude::*;
use state::{DocumentState, EngineMode};
use std::cell::RefCell;
use wasm_bindgen::prelude::*;

pub use wasm_bindgen_rayon::init_thread_pool;

thread_local! {
    static DOC_STATE: RefCell<DocumentState> = RefCell::new(DocumentState::default());
}

#[wasm_bindgen]
pub fn imgyne_init_panic_hook() {
    std::panic::set_hook(Box::new(|info| {
        web_sys::console::error_1(&format!("Imgyne engine panic: {info}").into());
    }));
}

#[wasm_bindgen]
pub fn imgyne_load_rgba(width: u32, height: u32, rgba: &[u8]) -> Result<(), JsValue> {
    let expected = (width as usize) * (height as usize) * 4;
    if rgba.len() != expected {
        return Err(JsValue::from_str("RGBA buffer length does not match dimensions"));
    }

    let pixel_count = (width as usize) * (height as usize);
    DOC_STATE.with(|cell| {
        let mut st = cell.borrow_mut();
        st.width = width;
        st.height = height;
        st.rgba_pixels = rgba.to_vec();
        st.region_labels = vec![1; pixel_count];
        st.filled_mask = vec![0; pixel_count];
    });

    Ok(())
}

#[wasm_bindgen]
pub fn imgyne_set_mode(mode_name: &str) {
    let mode = match mode_name {
        "paint-by-number" => EngineMode::PaintByNumber,
        "hex-mosaic" => EngineMode::HexMosaic,
        "tri-mosaic" => EngineMode::TriMosaic,
        "square-grid" => EngineMode::SquareGrid,
        "diamond-grid" => EngineMode::DiamondGrid,
        "voronoi" => EngineMode::Voronoi,
        "cross-stitch" => EngineMode::CrossStitch,
        "dot-to-dot" => EngineMode::DotToDot,
        "mystery-mosaic" => EngineMode::MysteryMosaic,
        "sketch-sobel" => EngineMode::SketchSobel,
        _ => EngineMode::PaintByNumber,
    };

    DOC_STATE.with(|cell| {
        cell.borrow_mut().mode = mode;
    });
}

#[wasm_bindgen]
pub fn imgyne_apply_adjustments(
    brightness: f32,
    contrast: f32,
    saturation: f32,
    blur_radius: u32,
    min_region_area: u32,
) {
    DOC_STATE.with(|cell| {
        let mut st = cell.borrow_mut();
        st.adjustments.brightness = brightness;
        st.adjustments.contrast = contrast;
        st.adjustments.saturation = saturation;
        st.adjustments.blur_radius = blur_radius;
        st.adjustments.min_region_area = min_region_area;

        if st.width == 0 || st.height == 0 || st.rgba_pixels.is_empty() {
            return;
        }

        let w = st.width as usize;
        let h = st.height as usize;
        let mut adjusted = st.rgba_pixels.clone();

        adjusted.par_chunks_mut(4).for_each(|px| {
            let mut r = px[0] as f32;
            let mut g = px[1] as f32;
            let mut b = px[2] as f32;

            let lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            r = lum + (r - lum) * saturation;
            g = lum + (g - lum) * saturation;
            b = lum + (b - lum) * saturation;

            r = ((r - 128.0) * contrast + 128.0) + brightness * 255.0;
            g = ((g - 128.0) * contrast + 128.0) + brightness * 255.0;
            b = ((b - 128.0) * contrast + 128.0) + brightness * 255.0;

            px[0] = r.clamp(0.0, 255.0) as u8;
            px[1] = g.clamp(0.0, 255.0) as u8;
            px[2] = b.clamp(0.0, 255.0) as u8;
        });

        let final_pixels = if blur_radius > 0 {
            let mut blurred = vec![0u8; adjusted.len()];
            let mut temp = vec![0u8; adjusted.len()];
            unsafe {
                ffi_zig::imgyne_gaussian_blur_rgba(
                    adjusted.as_ptr(),
                    blurred.as_mut_ptr(),
                    temp.as_mut_ptr(),
                    w,
                    h,
                    blur_radius as usize,
                );
            }
            blurred
        } else {
            adjusted
        };

        let colors = st.color_count.max(2) as usize;
        let pixel_count = w * h;
        let mut labels = vec![1u32; pixel_count];

        for i in 0..pixel_count {
            let p = i * 4;
            let r = final_pixels[p] as usize;
            let g = final_pixels[p + 1] as usize;
            let b = final_pixels[p + 2] as usize;
            let bin = ((r * 31 + g * 17 + b * 13) % colors) as u32 + 1;
            labels[i] = bin;
        }

        st.rgba_pixels = final_pixels;
        st.region_labels = labels;
    });
}

#[wasm_bindgen]
pub fn imgyne_flood_fill(x: u32, y: u32, color_index: u32) -> usize {
    DOC_STATE.with(|cell| {
        let mut st = cell.borrow_mut();
        let w = st.width as usize;
        let h = st.height as usize;
        if w == 0 || h == 0 || st.region_labels.is_empty() {
            return 0;
        }

        let mut queue = vec![0usize; w * h];
        let count = unsafe {
            ffi_zig::imgyne_flood_fill_region(
                st.region_labels.as_mut_ptr(),
                w,
                h,
                x as usize,
                y as usize,
                color_index,
                queue.as_mut_ptr(),
            )
        };

        for idx in 0..w * h {
            if st.region_labels[idx] == color_index {
                st.filled_mask[idx] = 1;
            }
        }
        count
    })
}

#[wasm_bindgen]
pub fn imgyne_render_preview_rgba() -> Vec<u8> {
    DOC_STATE.with(|cell| {
        let st = cell.borrow();
        if st.width == 0 || st.height == 0 {
            return Vec::new();
        }

        let w = st.width as usize;
        let h = st.height as usize;

        if st.mode == EngineMode::SketchSobel {
            let mut gray = vec![0u8; w * h];
            for i in 0..(w * h) {
                let p = i * 4;
                let g = 0.299 * (st.rgba_pixels[p] as f32)
                    + 0.587 * (st.rgba_pixels[p + 1] as f32)
                    + 0.114 * (st.rgba_pixels[p + 2] as f32);
                gray[i] = g.clamp(0.0, 255.0) as u8;
            }
            let mut edges = vec![0u8; w * h];
            unsafe {
                ffi_zig::imgyne_sobel_edges(gray.as_ptr(), edges.as_mut_ptr(), w, h, 48);
            }
            let mut out = vec![255u8; w * h * 4];
            for i in 0..(w * h) {
                let val = 255u8.saturating_sub(edges[i]);
                let p = i * 4;
                out[p] = val;
                out[p + 1] = val;
                out[p + 2] = val;
                out[p + 3] = 255;
            }
            return out;
        }

        let mut out = st.rgba_pixels.clone();
        for i in 0..(w * h) {
            if st.filled_mask.get(i).copied().unwrap_or(0) == 1 {
                let lbl = st.region_labels.get(i).copied().unwrap_or(1);
                let p = i * 4;
                out[p] = ((lbl.wrapping_mul(53)) % 220 + 25) as u8;
                out[p + 1] = ((lbl.wrapping_mul(97)) % 220 + 25) as u8;
                out[p + 2] = ((lbl.wrapping_mul(151)) % 220 + 25) as u8;
            }
        }
        out
    })
}
