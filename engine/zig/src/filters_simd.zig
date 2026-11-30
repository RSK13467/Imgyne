const std = @import("std");

pub fn sobelEdges(
    gray_ptr: [*]const u8,
    edges_out_ptr: [*]u8,
    width: usize,
    height: usize,
    threshold: u8,
) void {
    if (width < 3 or height < 3) return;

    var y: usize = 1;
    while (y < height - 1) : (y += 1) {
        const row_prev = (y - 1) * width;
        const row_curr = y * width;
        const row_next = (y + 1) * width;

        var x: usize = 1;
        while (x < width - 1) : (x += 1) {
            const p00: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_prev + x - 1])));
            const p01: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_prev + x])));
            const p02: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_prev + x + 1])));

            const p10: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_curr + x - 1])));
            const p12: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_curr + x + 1])));

            const p20: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_next + x - 1])));
            const p21: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_next + x])));
            const p22: i32 = @intFromFloat(@as(f32, @floatFromInt(gray_ptr[row_next + x + 1])));

            const gx = -p00 + p02 - 2 * p10 + 2 * p12 - p20 + p22;
            const gy = -p00 - 2 * p01 - p02 + p20 + 2 * p21 + p22;
            const mag = @min(255, @as(usize, @intFromFloat(@sqrt(@as(f32, @floatFromInt(gx * gx + gy * gy))))));

            edges_out_ptr[row_curr + x] = if (mag >= threshold) 255 else 0;
        }
    }
}

pub fn gaussianBlurRgba(
    src_ptr: [*]const u8,
    dst_ptr: [*]u8,
    temp_ptr: [*]u8,
    width: usize,
    height: usize,
    radius: usize,
) void {
    const r = @min(radius, 24);
    if (r == 0 or width == 0 or height == 0) {
        const total_bytes = width * height * 4;
        @memcpy(dst_ptr[0..total_bytes], src_ptr[0..total_bytes]);
        return;
    }

    const window_f: f32 = @floatFromInt(r * 2 + 1);

    // Horizontal pass into temp_ptr
    var y: usize = 0;
    while (y < height) : (y += 1) {
        var x: usize = 0;
        while (x < width) : (x += 1) {
            var sum_r: f32 = 0;
            var sum_g: f32 = 0;
            var sum_b: f32 = 0;
            var sum_a: f32 = 0;

            var k: isize = -@as(isize, @intCast(r));
            const k_end: isize = @as(isize, @intCast(r));
            while (k <= k_end) : (k += 1) {
                const sx_i = @as(isize, @intCast(x)) + k;
                const sx: usize = @intCast(std.math.clamp(sx_i, 0, @as(isize, @intCast(width - 1))));
                const idx = (y * width + sx) * 4;
                sum_r += @floatFromInt(src_ptr[idx]);
                sum_g += @floatFromInt(src_ptr[idx + 1]);
                sum_b += @floatFromInt(src_ptr[idx + 2]);
                sum_a += @floatFromInt(src_ptr[idx + 3]);
            }

            const out_idx = (y * width + x) * 4;
            temp_ptr[out_idx] = @intFromFloat(std.math.clamp(sum_r / window_f, 0.0, 255.0));
            temp_ptr[out_idx + 1] = @intFromFloat(std.math.clamp(sum_g / window_f, 0.0, 255.0));
            temp_ptr[out_idx + 2] = @intFromFloat(std.math.clamp(sum_b / window_f, 0.0, 255.0));
            temp_ptr[out_idx + 3] = @intFromFloat(std.math.clamp(sum_a / window_f, 0.0, 255.0));
        }
    }

    // Vertical pass from temp_ptr into dst_ptr
    y = 0;
    while (y < height) : (y += 1) {
        var x: usize = 0;
        while (x < width) : (x += 1) {
            var sum_r: f32 = 0;
            var sum_g: f32 = 0;
            var sum_b: f32 = 0;
            var sum_a: f32 = 0;

            var k: isize = -@as(isize, @intCast(r));
            const k_end: isize = @as(isize, @intCast(r));
            while (k <= k_end) : (k += 1) {
                const sy_i = @as(isize, @intCast(y)) + k;
                const sy: usize = @intCast(std.math.clamp(sy_i, 0, @as(isize, @intCast(height - 1))));
                const idx = (sy * width + x) * 4;
                sum_r += @floatFromInt(temp_ptr[idx]);
                sum_g += @floatFromInt(temp_ptr[idx + 1]);
                sum_b += @floatFromInt(temp_ptr[idx + 2]);
                sum_a += @floatFromInt(temp_ptr[idx + 3]);
            }

            const out_idx = (y * width + x) * 4;
            dst_ptr[out_idx] = @intFromFloat(std.math.clamp(sum_r / window_f, 0.0, 255.0));
            dst_ptr[out_idx + 1] = @intFromFloat(std.math.clamp(sum_g / window_f, 0.0, 255.0));
            dst_ptr[out_idx + 2] = @intFromFloat(std.math.clamp(sum_b / window_f, 0.0, 255.0));
            dst_ptr[out_idx + 3] = @intFromFloat(std.math.clamp(sum_a / window_f, 0.0, 255.0));
        }
    }
}
