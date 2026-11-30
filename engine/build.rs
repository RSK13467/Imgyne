use std::env;
use std::path::PathBuf;
use std::process::Command;

fn main() {
    println!("cargo:rerun-if-changed=zig/build.zig");
    println!("cargo:rerun-if-changed=zig/src");

    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR missing"));
    let zig_dir = PathBuf::from("zig");

    let status = Command::new("zig")
        .current_dir(&zig_dir)
        .args([
            "build",
            "-Dtarget=wasm32-freestanding-musl",
            "-Dcpu=baseline+simd128+atomics+bulk_memory",
            "-Doptimize=ReleaseFast",
            "--prefix-lib-dir",
            out_dir.to_str().unwrap(),
        ])
        .status()
        .expect("Failed to execute zig build");

    assert!(status.success(), "Zig SIMD static library build failed");

    println!("cargo:rustc-link-search=native={}", out_dir.display());
    println!("cargo:rustc-link-lib=static=imgyne_simd");
}
