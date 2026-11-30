const cielab = @import("cielab_simd.zig");
const filters = @import("filters_simd.zig");
const floodfill = @import("floodfill_bfs.zig");

export fn imgyne_rgb_to_lab_batch(
    rgba_ptr: [*]const u8,
    lab_out_ptr: [*]f32,
    pixel_count: usize,
) void {
    cielab.rgbToLabBatch(rgba_ptr, lab_out_ptr, pixel_count);
}

export fn imgyne_delta_e_2000_batch(
    lab_a_ptr: [*]const f32,
    lab_b_ptr: [*]const f32,
    out_dist_ptr: [*]f32,
    count: usize,
) void {
    cielab.deltaE2000Batch(lab_a_ptr, lab_b_ptr, out_dist_ptr, count);
}

export fn imgyne_sobel_edges(
    gray_ptr: [*]const u8,
    edges_out_ptr: [*]u8,
    width: usize,
    height: usize,
    threshold: u8,
) void {
    filters.sobelEdges(gray_ptr, edges_out_ptr, width, height, threshold);
}

export fn imgyne_gaussian_blur_rgba(
    src_ptr: [*]const u8,
    dst_ptr: [*]u8,
    temp_ptr: [*]u8,
    width: usize,
    height: usize,
    radius: usize,
) void {
    filters.gaussianBlurRgba(src_ptr, dst_ptr, temp_ptr, width, height, radius);
}

export fn imgyne_flood_fill_region(
    labels_ptr: [*]u32,
    width: usize,
    height: usize,
    start_x: usize,
    start_y: usize,
    new_label: u32,
    queue_ptr: [*]usize,
) usize {
    return floodfill.floodFillRegion(
        labels_ptr,
        width,
        height,
        start_x,
        start_y,
        new_label,
        queue_ptr,
    );
}
