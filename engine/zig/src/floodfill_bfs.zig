pub fn floodFillRegion(
    labels_ptr: [*]u32,
    width: usize,
    height: usize,
    start_x: usize,
    start_y: usize,
    new_label: u32,
    queue_ptr: [*]usize,
) usize {
    if (width == 0 or height == 0 or start_x >= width or start_y >= height) {
        return 0;
    }

    const total = width * height;
    const start_idx = start_y * width + start_x;
    const target_label = labels_ptr[start_idx];

    if (target_label == new_label) {
        return 0;
    }

    var head: usize = 0;
    var tail: usize = 0;

    labels_ptr[start_idx] = new_label;
    queue_ptr[tail] = start_idx;
    tail += 1;

    var filled_count: usize = 0;

    while (head < tail and tail < total) {
        const curr = queue_ptr[head];
        head += 1;
        filled_count += 1;

        const cx = curr % width;
        const cy = curr / width;

        if (cx > 0) {
            const left = curr - 1;
            if (labels_ptr[left] == target_label) {
                labels_ptr[left] = new_label;
                queue_ptr[tail] = left;
                tail += 1;
            }
        }
        if (cx + 1 < width) {
            const right = curr + 1;
            if (labels_ptr[right] == target_label) {
                labels_ptr[right] = new_label;
                queue_ptr[tail] = right;
                tail += 1;
            }
        }
        if (cy > 0) {
            const up = curr - width;
            if (labels_ptr[up] == target_label) {
                labels_ptr[up] = new_label;
                queue_ptr[tail] = up;
                tail += 1;
            }
        }
        if (cy + 1 < height) {
            const down = curr + width;
            if (labels_ptr[down] == target_label) {
                labels_ptr[down] = new_label;
                queue_ptr[tail] = down;
                tail += 1;
            }
        }
    }

    return filled_count;
}
