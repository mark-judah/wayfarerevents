#!/usr/bin/env python3
"""Generate the Wayfarer brand PNGs with the standard library only.

Run from the repo root:  python3 scripts/generate-assets.py

The mark is a gold "W" on a night-green disc; the app icon adds an ivory ground.
Everything is drawn on an RGBA canvas and written as PNG, so the repo needs no
image toolchain.
"""

import os
import struct
import zlib

IVORY = (246, 241, 231, 255)
NIGHT_GREEN = (15, 42, 34, 255)
GOLD = (200, 162, 74, 255)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")


def blank(width, height, color=(0, 0, 0, 0)):
    return [list(color) * width for _ in range(height)]


def blend(canvas, x, y, color):
    h = len(canvas)
    w = len(canvas[0]) // 4
    if not (0 <= x < w and 0 <= y < h):
        return
    i = x * 4
    dst = canvas[y][i:i + 4]
    sa = color[3] / 255.0
    da = dst[3] / 255.0
    out_a = sa + da * (1 - sa)
    if out_a <= 0:
        return
    for k in range(3):
        canvas[y][i + k] = round((color[k] * sa + dst[k] * da * (1 - sa)) / out_a)
    canvas[y][i + 3] = round(out_a * 255)


def fill_circle(canvas, cx, cy, radius, color):
    r2 = radius * radius
    h = len(canvas)
    w = len(canvas[0]) // 4
    for y in range(max(0, int(cy - radius)), min(h, int(cy + radius) + 2)):
        for x in range(max(0, int(cx - radius)), min(w, int(cx + radius) + 2)):
            if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r2:
                blend(canvas, x, y, color)


def fill_thick_polyline(canvas, points, radius, color):
    """Fill every pixel within `radius` of any segment (rounded joins and ends)."""
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    h = len(canvas)
    w = len(canvas[0]) // 4
    segments = list(zip(points, points[1:]))
    left = max(0, int(min(xs) - radius))
    right = min(w, int(max(xs) + radius) + 2)
    top = max(0, int(min(ys) - radius))
    bottom = min(h, int(max(ys) + radius) + 2)
    r2 = radius * radius
    for y in range(top, bottom):
        py = y + 0.5
        for x in range(left, right):
            px = x + 0.5
            hit = False
            for (x1, y1), (x2, y2) in segments:
                dx = x2 - x1
                dy = y2 - y1
                length2 = dx * dx + dy * dy
                t = 0.0 if length2 == 0 else ((px - x1) * dx + (py - y1) * dy) / length2
                t = max(0.0, min(1.0, t))
                qx = x1 + t * dx
                qy = y1 + t * dy
                if (px - qx) ** 2 + (py - qy) ** 2 <= r2:
                    hit = True
                    break
            if hit:
                blend(canvas, x, y, color)


def downsample(canvas, factor):
    h = len(canvas)
    w = len(canvas[0]) // 4
    out_h, out_w = h // factor, w // factor
    out = blank(out_w, out_h)
    for y in range(out_h):
        row = []
        for x in range(out_w):
            r = g = b = a = 0
            for dy in range(factor):
                src = canvas[y * factor + dy]
                for dx in range(factor):
                    i = (x * factor + dx) * 4
                    r += src[i]
                    g += src[i + 1]
                    b += src[i + 2]
                    a += src[i + 3]
            n = factor * factor
            row.extend([r // n, g // n, b // n, a // n])
        out[y] = row
    return out


def png_bytes(canvas, width=None):
    height = len(canvas)
    width = width or len(canvas[0]) // 4
    raw = b"".join(b"\x00" + bytes(row) for row in canvas)

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    header = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def draw_mark(canvas, cx, cy, scale, disc=True):
    """Night-green disc (optional) with a gold sun and a gold W."""
    if disc:
        fill_circle(canvas, cx, cy, 360 * scale, NIGHT_GREEN)
    fill_circle(canvas, cx, cy - 205 * scale, 34 * scale, GOLD)
    w_points = [
        (cx - 170 * scale, cy - 90 * scale),
        (cx - 85 * scale, cy + 165 * scale),
        (cx, cy + 10 * scale),
        (cx + 85 * scale, cy + 165 * scale),
        (cx + 170 * scale, cy - 90 * scale),
    ]
    fill_thick_polyline(canvas, w_points, 44 * scale, GOLD)


def save(name, canvas):
    path = os.path.join(ASSETS, name)
    with open(path, "wb") as fh:
        fh.write(png_bytes(canvas))
    print("wrote", path)


def main():
    os.makedirs(ASSETS, exist_ok=True)

    # Full app icon: ivory ground, centred mark.
    icon = blank(1024, 1024, IVORY)
    draw_mark(icon, 512, 512, 1.0)
    save("icon.png", icon)

    # Android adaptive foreground: transparent, mark inside the safe zone.
    # The same transparent mark is the splash image and the login brand mark.
    adaptive = blank(1024, 1024)
    draw_mark(adaptive, 512, 512, 0.78)
    save("adaptive-icon.png", adaptive)
    save("splash-icon.png", adaptive)
    save("wayfarer-mark.png", downsample(adaptive, 2))

    # Favicon from a supersampled icon.
    save("favicon.png", downsample(icon, 16))


if __name__ == "__main__":
    main()
