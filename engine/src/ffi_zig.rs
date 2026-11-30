unsafe extern "C" {
    pub fn imgyne_rgb_to_lab_batch(
        rgba_ptr: *const u8,
        lab_out_ptr: *mut f32,
        pixel_count: usize,
    );

    pub fn imgyne_delta_e_2000_batch(
        lab_a_ptr: *const f32,
        lab_b_ptr: *const f32,
        out_dist_ptr: *mut f32,
        count: usize,
    );

    pub fn imgyne_sobel_edges(
        gray_ptr: *const u8,
        edges_out_ptr: *mut u8,
        width: usize,
        height: usize,
        threshold: u8,
    );

    pub fn imgyne_gaussian_blur_rgba(
        src_ptr: *const u8,
        dst_ptr: *mut u8,
        temp_ptr: *mut u8,
        width: usize,
        height: usize,
        radius: usize,
    );

    pub fn imgyne_flood_fill_region(
        labels_ptr: *mut u32,
        width: usize,
        height: usize,
        start_x: usize,
        start_y: usize,
        new_label: u32,
        queue_ptr: *mut usize,
    ) -> usize;
}
