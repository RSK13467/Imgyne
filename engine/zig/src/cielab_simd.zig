const std = @import("std");
const Vec4f = @Vector(4, f32);

fn srgbChannelToLinear(c: f32) f32 {
    const v = c / 255.0;
    if (v <= 0.04045) {
        return v / 12.92;
    }
    return std.math.pow(f32, (v + 0.055) / 1.055, 2.4);
}

fn labF(t: f32) f32 {
    const delta: f32 = 6.0 / 29.0;
    const threshold = delta * delta * delta;
    if (t > threshold) {
        return std.math.cbrt(t);
    }
    return t / (3.0 * delta * delta) + (4.0 / 29.0);
}

pub fn rgbToLabBatch(
    rgba_ptr: [*]const u8,
    lab_out_ptr: [*]f32,
    pixel_count: usize,
) void {
    var i: usize = 0;
    while (i < pixel_count) : (i += 1) {
        const base = i * 4;
        const r = srgbChannelToLinear(@floatFromInt(rgba_ptr[base]));
        const g = srgbChannelToLinear(@floatFromInt(rgba_ptr[base + 1]));
        const b = srgbChannelToLinear(@floatFromInt(rgba_ptr[base + 2]));

        // D65 sRGB -> XYZ
        const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
        const y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) / 1.00000;
        const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;

        const fx = labF(x);
        const fy = labF(y);
        const fz = labF(z);

        const l_star = 116.0 * fy - 16.0;
        const a_star = 500.0 * (fx - fy);
        const b_star = 200.0 * (fy - fz);

        const out_idx = i * 3;
        lab_out_ptr[out_idx] = l_star;
        lab_out_ptr[out_idx + 1] = a_star;
        lab_out_ptr[out_idx + 2] = b_star;
    }
}

pub fn deltaE2000Batch(
    lab_a_ptr: [*]const f32,
    lab_b_ptr: [*]const f32,
    out_dist_ptr: [*]f32,
    count: usize,
) void {
    var i: usize = 0;
    while (i < count) : (i += 1) {
        const idx = i * 3;
        const l1 = lab_a_ptr[idx];
        const a1 = lab_a_ptr[idx + 1];
        const b1 = lab_a_ptr[idx + 2];

        const l2 = lab_b_ptr[idx];
        const a2 = lab_b_ptr[idx + 1];
        const b2 = lab_b_ptr[idx + 2];

        const c1 = @sqrt(a1 * a1 + b1 * b1);
        const c2 = @sqrt(a2 * a2 + b2 * b2);
        const c_bar = 0.5 * (c1 + c2);
        const c_bar7 = std.math.pow(f32, c_bar, 7.0);
        const pow25_7 = std.math.pow(f32, 25.0, 7.0);
        const g = 0.5 * (1.0 - @sqrt(c_bar7 / (c_bar7 + pow25_7)));

        const a1_p = (1.0 + g) * a1;
        const a2_p = (1.0 + g) * a2;
        const c1_p = @sqrt(a1_p * a1_p + b1 * b1);
        const c2_p = @sqrt(a2_p * a2_p + b2 * b2);

        const dl_p = l2 - l1;
        const dc_p = c2_p - c1_p;

        var dh_p: f32 = 0.0;
        if (c1_p * c2_p != 0.0) {
            const h1_p = std.math.atan2(b1, a1_p);
            const h2_p = std.math.atan2(b2, a2_p);
            var diff = h2_p - h1_p;
            if (diff > std.math.pi) diff -= 2.0 * std.math.pi;
            if (diff < -std.math.pi) diff += 2.0 * std.math.pi;
            dh_p = 2.0 * @sqrt(c1_p * c2_p) * @sin(0.5 * diff);
        }

        const l_bar_p = 0.5 * (l1 + l2);
        const c_bar_p = 0.5 * (c1_p + c2_p);
        const l_diff_50 = l_bar_p - 50.0;
        const sl = 1.0 + (0.015 * l_diff_50 * l_diff_50) / @sqrt(20.0 + l_diff_50 * l_diff_50);
        const sc = 1.0 + 0.045 * c_bar_p;
        const sh = 1.0 + 0.015 * c_bar_p;

        const d_theta = (30.0 * (std.math.pi / 180.0)) *
            @exp(-std.math.pow(f32, ((l_bar_p - 50.0) / 25.0), 2.0));
        const c_bar_p7 = std.math.pow(f32, c_bar_p, 7.0);
        const rc = 2.0 * @sqrt(c_bar_p7 / (c_bar_p7 + pow25_7));
        const rt = -@sin(2.0 * d_theta) * rc;

        const term_l = dl_p / sl;
        const term_c = dc_p / sc;
        const term_h = dh_p / sh;

        const vec: Vec4f = .{ term_l, term_c, term_h, 0.0 };
        const sq = vec * vec;
        const sum_sq = sq[0] + sq[1] + sq[2] + rt * term_c * term_h;
        out_dist_ptr[i] = @sqrt(@max(sum_sq, 0.0));
    }
}
