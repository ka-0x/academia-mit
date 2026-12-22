#!/usr/bin/env python3
"""Trace the official Khaos Group K mark from page 1 of KHAOS_GROUP.pdf.

The PDF embeds the mark as a 600x600 JPEG (flat gold on near-black, all
straight edges). This script extracts that image with `pdfimages`, measures
the gold coverage per pixel, traces the 0.5 coverage contour at 4x
resolution and simplifies it to straight lines. The result is a clean,
single-colour SVG path with a transparent background.

Usage:
    python3 scripts/trace-khaos-logo.py /path/to/KHAOS_GROUP.pdf [out.svg]

Requires: poppler-utils (pdfimages) and Pillow.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageFilter

UPSCALE = 4
THRESHOLD = 0.5
# RDP tolerance in upscaled pixels (0.375 px at source resolution).
RDP_TOLERANCE = 1.5
# Output viewBox size. The traced mark keeps its original aspect ratio.
VIEWBOX = 512.0
PADDING = 0.04  # fraction of the mark's largest side


def extract_page1_image(pdf: Path, workdir: Path) -> Path:
    prefix = workdir / "mark"
    subprocess.run(
        ["pdfimages", "-f", "1", "-l", "1", "-j", str(pdf), str(prefix)],
        check=True,
    )
    images = sorted(workdir.glob("mark-*"))
    if len(images) != 1:
        raise SystemExit(f"Expected exactly 1 image on page 1, found {len(images)}")
    return images[0]


def coverage_map(image: Path) -> tuple[list[list[float]], tuple[int, int, int], tuple[int, int, int]]:
    rgb = Image.open(image).convert("RGB")
    px = rgb.load()
    w, h = rgb.size
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    bg = tuple(sorted(c[i] for c in corners)[1] for i in range(3))
    gold_pixels = [px[x, y] for y in range(h) for x in range(w) if px[x, y][0] > 170 and px[x, y][2] < 140]
    if not gold_pixels:
        raise SystemExit("No gold pixels found")
    gold = tuple(sorted(p[i] for p in gold_pixels)[len(gold_pixels) // 2] for i in range(3))
    alpha = [[0.0] * w for _ in range(h)]

    def luma(c: tuple[int, int, int]) -> float:
        # JPEG keeps luma at full resolution, so it gives the cleanest edges.
        return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

    lo, hi = luma(bg), luma(gold)
    span = max(1.0, hi - lo)
    for y in range(h):
        for x in range(w):
            alpha[y][x] = max(0.0, min(1.0, (luma(px[x, y]) - lo) / span))
    return alpha, bg, gold


def trace_mask(mask: list[list[bool]]) -> list[list[tuple[int, int]]]:
    """Trace boundaries of a binary mask. Foreground pixels stay on the right,
    so outer contours run clockwise and holes run counter-clockwise."""
    h = len(mask)
    w = len(mask[0])
    edges: dict[tuple[int, int], list[tuple[int, int]]] = {}

    def add(a: tuple[int, int], b: tuple[int, int]) -> None:
        edges.setdefault(a, []).append(b)

    for y in range(h):
        row = mask[y]
        for x in range(w):
            if not row[x]:
                continue
            if y == 0 or not mask[y - 1][x]:
                add((x, y), (x + 1, y))
            if x == w - 1 or not row[x + 1]:
                add((x + 1, y), (x + 1, y + 1))
            if y == h - 1 or not mask[y + 1][x]:
                add((x + 1, y + 1), (x, y + 1))
            if x == 0 or not row[x - 1]:
                add((x, y + 1), (x, y))

    loops: list[list[tuple[int, int]]] = []
    while edges:
        start = next(iter(edges))
        loop = [start]
        current = start
        while True:
            nxt = edges[current].pop()
            if not edges[current]:
                del edges[current]
            if nxt == start:
                break
            loop.append(nxt)
            current = nxt
            if current not in edges:
                break
        loops.append(loop)
    return loops


def point_line_distance(p: tuple[float, float], a: tuple[float, float], b: tuple[float, float]) -> float:
    dx, dy = b[0] - a[0], b[1] - a[1]
    if dx == 0 and dy == 0:
        return ((p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2) ** 0.5
    t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    return ((p[0] - (a[0] + t * dx)) ** 2 + (p[1] - (a[1] + t * dy)) ** 2) ** 0.5


def rdp(points: list[tuple[float, float]], epsilon: float) -> list[tuple[float, float]]:
    if len(points) < 3:
        return points
    a, b = points[0], points[-1]
    index = -1
    max_dist = 0.0
    for i in range(1, len(points) - 1):
        d = point_line_distance(points[i], a, b)
        if d > max_dist:
            index, max_dist = i, d
    if max_dist > epsilon:
        left = rdp(points[: index + 1], epsilon)
        right = rdp(points[index:], epsilon)
        return left[:-1] + right
    return [a, b]


def simplify_closed_loop(loop: list[tuple[int, int]], epsilon: float) -> list[tuple[float, float]]:
    # Split the closed loop at its farthest point from the first vertex.
    first = loop[0]
    far = max(range(len(loop)), key=lambda i: (loop[i][0] - first[0]) ** 2 + (loop[i][1] - first[1]) ** 2)
    pts = [(float(x), float(y)) for x, y in loop]
    a = rdp(pts[: far + 1], epsilon)
    b = rdp(pts[far:] + [pts[0]], epsilon)
    return a[:-1] + b[:-1]


def area(loop: list[tuple[float, float]]) -> float:
    total = 0.0
    for i in range(len(loop)):
        x1, y1 = loop[i]
        x2, y2 = loop[(i + 1) % len(loop)]
        total += x1 * y2 - x2 * y1
    return total / 2.0


def fmt(v: float) -> str:
    text = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if text in ("-0", "") else text


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    pdf = Path(sys.argv[1]).expanduser().resolve()
    out = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "public" / "brand" / "khaos-k-mark.svg"
    if not shutil.which("pdfimages"):
        raise SystemExit("pdfimages (poppler-utils) is required")

    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp)
        image = extract_page1_image(pdf, workdir)
        alpha, bg, gold = coverage_map(image)
        h, w = len(alpha), len(alpha[0])

        xs = [x for y in range(h) for x in range(w) if alpha[y][x] >= THRESHOLD]
        ys = [y for y in range(h) for x in range(w) if alpha[y][x] >= THRESHOLD]
        x0, x1, y0, y1 = min(xs), max(xs) + 1, min(ys), max(ys) + 1

        # Upscale the coverage field, then threshold at 4x resolution.
        crop = Image.new("L", (x1 - x0, y1 - y0))
        crop.putdata([int(round(alpha[y][x] * 255)) for y in range(y0, y1) for x in range(x0, x1)])
        crop = crop.filter(ImageFilter.MedianFilter(3))
        big = crop.resize(((x1 - x0) * UPSCALE, (y1 - y0) * UPSCALE), Image.BICUBIC)
        bw, bh = big.size
        data = big.tobytes()
        mask = [[data[y * bw + x] >= 128 for x in range(bw)] for y in range(bh)]

        loops = trace_mask(mask)
        simplified = []
        for loop in loops:
            pts = simplify_closed_loop(loop, RDP_TOLERANCE)
            if len(pts) >= 3 and abs(area(pts)) > (UPSCALE * 1.2) ** 2:
                simplified.append(pts)

    # Normalise to the output viewBox, keeping the original aspect ratio.
    src_w = (x1 - x0) * UPSCALE
    src_h = (y1 - y0) * UPSCALE
    inner = VIEWBOX * (1 - 2 * PADDING)
    scale = inner / max(src_w, src_h)
    off_x = (VIEWBOX - src_w * scale) / 2
    off_y = (VIEWBOX - src_h * scale) / 2

    subpaths = []
    for pts in simplified:
        coords = [(off_x + x * scale, off_y + y * scale) for x, y in pts]
        # Build explicit "M x y L x y ... Z" commands.
        parts = [f"M{fmt(coords[0][0])} {fmt(coords[0][1])}"]
        for x, y in coords[1:]:
            parts.append(f"L{fmt(x)} {fmt(y)}")
        parts.append("Z")
        subpaths.append(" ".join(parts))

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(VIEWBOX)} {fmt(VIEWBOX)}" role="img" aria-label="Khaos Group">\n'
        f"  <path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"{' '.join(subpaths)}\"/>\n"
        "</svg>\n"
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(svg, encoding="utf-8")
    print(f"background {bg}, gold {gold}")
    print(f"mark bbox in source: x {x0}-{x1}, y {y0}-{y1} ({x1 - x0}x{y1 - y0})")
    print(f"{len(simplified)} contours, {sum(len(p) for p in simplified)} vertices -> {out}")


if __name__ == "__main__":
    main()
