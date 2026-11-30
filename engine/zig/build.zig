const std = @import("std");

pub fn build(b: *std.Build) void {
    const target = b.standardTargetOptions(.{
        .default_target = .{
            .cpu_arch = .wasm32,
            .os_tag = .freestanding,
            .cpu_features_add = std.Target.wasm.featureSet(&.{
                .simd128,
                .atomics,
                .bulk_memory,
            }),
        },
    });
    const optimize = b.standardOptimizeOption(.{});

    const lib = b.addStaticLibrary(.{
        .name = "imgyne_simd",
        .root_source_file = b.path("src/simd_kernels.zig"),
        .target = target,
        .optimize = optimize,
    });

    lib.bundle_compiler_rt = true;
    b.installArtifact(lib);
}
