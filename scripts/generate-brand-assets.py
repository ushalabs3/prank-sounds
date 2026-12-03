#!/usr/bin/env python3
"""
Generate original PNG brand assets for Prank Sounds using pure Python (no external deps).
Motif: simple speaker + sound waves on warm white (#FAF8F5) with restrained orange (#EA580C).
"""

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMAGES_DIR = ROOT / "assets" / "images"
STORE_DIR = ROOT / "assets" / "store"

BG_WARM_WHITE = (250, 248, 245, 255)   # #FAF8F5
INK_DARK = (24, 24, 27, 255)           # #18181B
ACCENT_ORANGE = (234, 88, 12, 255)     # #EA580C
TRANSPARENT = (0, 0, 0, 0)
PURE_WHITE = (255, 255, 255, 255)


def write_png(path: Path, width: int, height: int, rgba: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter type 0
        raw.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def draw_speaker_motif(
    width: int,
    height: int,
    bg: tuple[int, int, int, int],
    speaker_col: tuple[int, int, int, int],
    wave_col: tuple[int, int, int, int],
    scale: float = 1.0,
) -> bytearray:
    buf = bytearray(width * height * 4)
    # Fill background
    for i in range(width * height):
        buf[i * 4 : i * 4 + 4] = bytes(bg)

    cx = width * 0.5
    cy = height * 0.5
    s = min(width, height) * 0.34 * scale

    for y in range(height):
        for x in range(width):
            nx = (x - cx) / s
            ny = (y - cy) / s

            in_speaker = False
            # Speaker body (rounded-ish rectangle on left)
            if -0.82 <= nx <= -0.40 and -0.34 <= ny <= 0.34:
                in_speaker = True
            # Speaker cone (trapezoid expanding rightwards)
            if -0.40 <= nx <= 0.05:
                t = (nx + 0.40) / 0.45
                half_h = 0.34 + t * 0.42
                if abs(ny) <= half_h:
                    in_speaker = True

            # Sound waves (2 concentric arcs on the right)
            in_wave = False
            dx = nx - (-0.02)
            dy = ny
            dist = math.hypot(dx, dy)
            if dx > 0.08 and abs(dy) <= dx * 1.15:
                if 0.30 <= dist <= 0.44 or 0.58 <= dist <= 0.72:
                    in_wave = True

            if in_speaker:
                idx = (y * width + x) * 4
                buf[idx : idx + 4] = bytes(speaker_col)
            elif in_wave:
                idx = (y * width + x) * 4
                buf[idx : idx + 4] = bytes(wave_col)

    return buf


def main() -> None:
    # App icon (1024x1024)
    write_png(IMAGES_DIR / "icon.png", 1024, 1024, draw_speaker_motif(1024, 1024, BG_WARM_WHITE, INK_DARK, ACCENT_ORANGE, 0.95))
    # Android adaptive foreground (1024x1024, safe zone scale ~0.68)
    write_png(IMAGES_DIR / "android-icon-foreground.png", 1024, 1024, draw_speaker_motif(1024, 1024, TRANSPARENT, INK_DARK, ACCENT_ORANGE, 0.68))
    # Android adaptive background (1024x1024)
    write_png(IMAGES_DIR / "android-icon-background.png", 1024, 1024, draw_speaker_motif(1024, 1024, BG_WARM_WHITE, BG_WARM_WHITE, BG_WARM_WHITE, 0.1))
    # Android adaptive monochrome (1024x1024)
    write_png(IMAGES_DIR / "android-icon-monochrome.png", 1024, 1024, draw_speaker_motif(1024, 1024, TRANSPARENT, PURE_WHITE, PURE_WHITE, 0.68))
    # Splash icon (512x512)
    write_png(IMAGES_DIR / "splash-icon.png", 512, 512, draw_speaker_motif(512, 512, TRANSPARENT, INK_DARK, ACCENT_ORANGE, 0.9))
    # Favicon (64x64)
    write_png(IMAGES_DIR / "favicon.png", 64, 64, draw_speaker_motif(64, 64, BG_WARM_WHITE, INK_DARK, ACCENT_ORANGE, 0.95))
    # Play Store feature graphic (1024x500)
    write_png(STORE_DIR / "feature-graphic.png", 1024, 500, draw_speaker_motif(1024, 500, BG_WARM_WHITE, INK_DARK, ACCENT_ORANGE, 0.9))
    print("Generated brand icons, splash, and Play Store feature graphic.")


if __name__ == "__main__":
    main()
