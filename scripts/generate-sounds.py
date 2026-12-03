#!/usr/bin/env python3
"""
Reproducible offline audio generator for Prank Sounds.
Generates 72 distinct, conservatively normalized (-3 dBFS peak) mono MP3 clips
using pure Python DSP synthesis + ffmpeg encoding.

License: Original procedural synthesis by Weekend Studio (CC0-1.0 / Commercial-ready).
No third-party copyrighted samples, no ultrasonic/painful frequencies.
"""

import hashlib
import json
import math
import os
import random
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

SAMPLE_RATE = 44100
TARGET_PEAK = 0.7079  # -3.0 dBFS conservative normalization

ROOT = Path(__file__).resolve().parent.parent
SOUNDS_DIR = ROOT / "assets" / "sounds"
MANIFEST_PATH = SOUNDS_DIR / "manifest.json"
REQUIRES_TS_PATH = ROOT / "src" / "features" / "sounds" / "soundRequires.ts"


def clamp(v: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return lo if v < lo else (hi if v > hi else v)


def soft_clip(v: float, drive: float = 1.5) -> float:
    return math.tanh(v * drive) / math.tanh(drive)


def adsr(t: float, dur: float, a: float = 0.01, d: float = 0.05, s: float = 0.8, r: float = 0.05) -> float:
    if t < 0 or t > dur:
        return 0.0
    if t < a:
        return t / max(a, 1e-5)
    if t < a + d:
        return 1.0 - (1.0 - s) * ((t - a) / max(d, 1e-5))
    if t > dur - r:
        return s * max(0.0, (dur - t) / max(r, 1e-5))
    return s


def lowpass(samples: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = dt / (rc + dt)
    out = [0.0] * len(samples)
    y = 0.0
    for i, x in enumerate(samples):
        y = y + alpha * (x - y)
        out[i] = y
    return out


def highpass(samples: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = rc / (rc + dt)
    out = [0.0] * len(samples)
    y = 0.0
    prev_x = 0.0
    for i, x in enumerate(samples):
        y = alpha * (y + x - prev_x)
        prev_x = x
        out[i] = y
    return out


def bandpass(samples: list[float], lo_hz: float, hi_hz: float) -> list[float]:
    return lowpass(highpass(samples, lo_hz), hi_hz)


def normalize_and_fade(samples: list[float], fade_ms: float = 8.0) -> list[float]:
    if not samples:
        return samples
    # Remove DC offset
    mean = sum(samples) / len(samples)
    samples = [s - mean for s in samples]
    # Gentle lowpass at 9.5 kHz to avoid harsh ultrasonic/aliasing artifacts
    samples = lowpass(samples, 9500.0)
    peak = max(abs(s) for s in samples)
    if peak > 1e-6:
        scale = TARGET_PEAK / peak
        samples = [s * scale for s in samples]
    fade_n = min(int(SAMPLE_RATE * fade_ms / 1000.0), len(samples) // 4)
    for i in range(fade_n):
        g = i / max(fade_n, 1)
        samples[i] *= g
        samples[-1 - i] *= g
    return samples


def synth(dur: float, fn) -> list[float]:
    n = int(SAMPLE_RATE * dur)
    return [fn(i / SAMPLE_RATE, dur, i) for i in range(n)]


def saw(phase: float) -> float:
    return 2.0 * (phase % 1.0) - 1.0


def square(phase: float, duty: float = 0.5) -> float:
    return 1.0 if (phase % 1.0) < duty else -1.0


def tri(phase: float) -> float:
    p = phase % 1.0
    return 4.0 * p if p < 0.25 else (2.0 - 4.0 * p if p < 0.75 else 4.0 * p - 4.0)


# --- Sound Recipes ---

def make_air_horn(f1: float, f2: float, dur: float, pulses: list[tuple[float, float]]) -> list[float]:
    rng = random.Random(int(f1 * 100 + dur * 10))
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p1 = p2 = p3 = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = 0.0
        for s_t, e_t in pulses:
            if s_t <= t <= e_t:
                env = max(env, adsr(t - s_t, e_t - s_t, 0.015, 0.04, 0.9, 0.05))
        vib = 1.0 + 0.008 * math.sin(2 * math.pi * 6.5 * t)
        p1 += (f1 * vib) / SAMPLE_RATE
        p2 += (f2 * vib) / SAMPLE_RATE
        p3 += (f1 * 1.5 * vib) / SAMPLE_RATE
        raw = 0.45 * saw(p1) + 0.40 * saw(p2) + 0.20 * square(p3, 0.4) + 0.06 * (rng.random() * 2 - 1)
        out[i] = soft_clip(raw, 2.2) * env
    return lowpass(out, 3600.0)


def make_foghorn() -> list[float]:
    dur = 2.6
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p1 = p2 = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.18, 0.2, 0.85, 0.45)
        f = 92.0 - 6.0 * (t / dur)
        p1 += f / SAMPLE_RATE
        p2 += (f * 1.498) / SAMPLE_RATE
        raw = 0.55 * saw(p1) + 0.35 * saw(p2) + 0.2 * math.sin(2 * math.pi * f * 0.5 * t)
        out[i] = soft_clip(raw, 1.8) * env
    return lowpass(out, 1400.0)


def make_bike_horn() -> list[float]:
    dur = 0.85
    pulses = [(0.0, 0.22), (0.30, 0.65)]
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = 0.0
        for s_t, e_t in pulses:
            if s_t <= t <= e_t:
                lt = t - s_t
                ld = e_t - s_t
                env = adsr(lt, ld, 0.01, 0.03, 0.85, 0.04)
                freq = 390.0 + 45.0 * math.sin(math.pi * lt / ld)
                p += freq / SAMPLE_RATE
                out[i] = soft_clip(0.6 * saw(p) + 0.4 * square(p * 1.01, 0.35), 2.0) * env
    return lowpass(out, 2600.0)


def make_kazoo() -> list[float]:
    dur = 1.2
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.03, 0.08, 0.85, 0.1)
        freq = 280.0 + 90.0 * math.sin(2 * math.pi * 2.2 * t)
        p += freq / SAMPLE_RATE
        buzz = saw(p) + 0.5 * square(p * 2.0, 0.25)
        out[i] = soft_clip(buzz, 2.5) * env
    return bandpass(out, 300.0, 3200.0)


def make_fanfare() -> list[float]:
    notes = [(0.0, 0.16, 523.25), (0.18, 0.34, 659.25), (0.36, 0.52, 783.99), (0.55, 1.35, 1046.5)]
    dur = 1.4
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        for s_t, e_t, f in notes:
            if s_t <= t <= e_t:
                env = adsr(t - s_t, e_t - s_t, 0.015, 0.05, 0.8, 0.06)
                p += f / SAMPLE_RATE
                out[i] += soft_clip(0.6 * saw(p) + 0.4 * math.sin(2 * math.pi * f * t), 1.6) * env
    return lowpass(out, 4200.0)


def make_clown_honk() -> list[float]:
    dur = 0.9
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        for s_t, e_t, f0 in [(0.0, 0.26, 310.0), (0.34, 0.78, 255.0)]:
            if s_t <= t <= e_t:
                lt = t - s_t
                env = adsr(lt, e_t - s_t, 0.01, 0.04, 0.8, 0.05)
                f = f0 - 35.0 * (lt / (e_t - s_t))
                p += f / SAMPLE_RATE
                out[i] = soft_clip(saw(p) * 0.7 + square(p * 1.5, 0.3) * 0.3, 2.4) * env
    return bandpass(out, 250.0, 2800.0)


def make_train_horn() -> list[float]:
    dur = 2.0
    freqs = [277.18, 349.23, 440.0]
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    ps = [0.0, 0.0, 0.0]
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.08, 0.1, 0.9, 0.25)
        s = 0.0
        for idx, f in enumerate(freqs):
            ps[idx] += (f * (1.0 + 0.004 * math.sin(2 * math.pi * 5 * t))) / SAMPLE_RATE
            s += saw(ps[idx]) * 0.33
        out[i] = soft_clip(s, 1.9) * env
    return lowpass(out, 3000.0)


def make_vuvuzela() -> list[float]:
    dur = 1.8
    rng = random.Random(42)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.06, 0.1, 0.88, 0.15)
        f = 233.0 + 4.0 * math.sin(2 * math.pi * 11 * t)
        p += f / SAMPLE_RATE
        raw = 0.7 * saw(p) + 0.25 * square(p * 2.0, 0.3) + 0.1 * (rng.random() * 2 - 1)
        out[i] = soft_clip(raw, 2.3) * env
    return bandpass(out, 200.0, 2400.0)


# --- Haircut / Clipper ---

def make_clipper_loop(base_hz: float = 118.0, dur: float = 2.0, sweep: bool = False, seed: int = 10) -> list[float]:
    """Seamless-friendly continuous electric clipper hum + blade buzz."""
    rng = random.Random(seed)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    # Ensure integer number of cycles for seamless loop when sweep=False
    exact_hz = round(base_hz * dur) / dur if not sweep else base_hz
    for i in range(n):
        t = i / SAMPLE_RATE
        mod = 1.0 + (0.25 * math.sin(2 * math.pi * 0.8 * t) if sweep else 0.0)
        buzz = (
            0.50 * math.sin(2 * math.pi * exact_hz * t)
            + 0.35 * saw((exact_hz * t) % 1.0)
            + 0.20 * square((exact_hz * 2.0 * t) % 1.0, 0.35)
            + 0.12 * (rng.random() * 2 - 1)
        )
        # Blade rattle at ~236 Hz
        rattle = 0.85 + 0.15 * math.sin(2 * math.pi * (exact_hz * 2.0) * t)
        out[i] = soft_clip(buzz * rattle * mod, 1.7)
    out = bandpass(out, 95.0, 4200.0)
    if not sweep:
        # Crossfade loop ends for seamless playback
        xf = int(SAMPLE_RATE * 0.04)
        for i in range(xf):
            a = i / xf
            out[i] = out[i] * a + out[n - xf + i] * (1.0 - a)
    return out


def make_scissors_snip() -> list[float]:
    dur = 1.1
    rng = random.Random(77)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for snip_t in [0.05, 0.42, 0.78]:
        s_i = int(snip_t * SAMPLE_RATE)
        snip_len = int(0.09 * SAMPLE_RATE)
        for j in range(snip_len):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            env = math.exp(-lt * 45.0)
            metallic = math.sin(2 * math.pi * 2400 * lt) * 0.4 + math.sin(2 * math.pi * 3950 * lt) * 0.3
            scrape = (rng.random() * 2 - 1) * 0.6
            out[s_i + j] += (metallic + scrape) * env
    return bandpass(out, 800.0, 6500.0)


def make_razor_scrape() -> list[float]:
    dur = 1.3
    rng = random.Random(88)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for stroke_t in [0.08, 0.65]:
        s_i = int(stroke_t * SAMPLE_RATE)
        stroke_len = int(0.42 * SAMPLE_RATE)
        for j in range(stroke_len):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            env = adsr(lt, 0.42, 0.03, 0.08, 0.7, 0.1)
            out[s_i + j] += (rng.random() * 2 - 1) * env
    return bandpass(out, 1200.0, 5200.0)


def make_comb_tap() -> list[float]:
    dur = 0.8
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for k in range(14):
        s_i = int((0.04 + k * 0.038) * SAMPLE_RATE)
        f = 900.0 + k * 95.0
        for j in range(int(0.03 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            out[s_i + j] += math.sin(2 * math.pi * f * lt) * math.exp(-lt * 110.0)
    return out


def make_hair_dryer() -> list[float]:
    dur = 2.0
    rng = random.Random(99)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.25, 0.1, 0.9, 0.35)
        motor = 0.25 * math.sin(2 * math.pi * 195 * t) + 0.15 * math.sin(2 * math.pi * 390 * t)
        air = 0.75 * (rng.random() * 2 - 1)
        out[i] = (motor + air) * env
    return bandpass(out, 150.0, 3200.0)


# --- Doorbell / Knock ---

def make_chime(notes: list[tuple[float, float, float]], dur: float) -> list[float]:
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for start, freq, decay in notes:
        s_i = int(start * SAMPLE_RATE)
        for j in range(n - s_i):
            lt = j / SAMPLE_RATE
            env = (1.0 - math.exp(-lt * 250.0)) * math.exp(-lt * decay)
            tone = (
                0.65 * math.sin(2 * math.pi * freq * lt)
                + 0.25 * math.sin(2 * math.pi * freq * 2.0 * lt) * math.exp(-lt * 3.0)
                + 0.10 * math.sin(2 * math.pi * freq * 3.0 * lt) * math.exp(-lt * 6.0)
            )
            out[s_i + j] += tone * env
    return out


def make_knock(hits: list[float], base_hz: float, dur: float, seed: int = 1) -> list[float]:
    rng = random.Random(seed)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for h_t in hits:
        s_i = int(h_t * SAMPLE_RATE)
        for j in range(int(0.18 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            f = base_hz * (1.0 + 0.6 * math.exp(-lt * 60.0))
            thump = math.sin(2 * math.pi * f * lt) * math.exp(-lt * 26.0)
            crack = (rng.random() * 2 - 1) * math.exp(-lt * 95.0) * 0.45
            out[s_i + j] += thump + crack
    return lowpass(out, 2400.0)


def make_door_slam() -> list[float]:
    dur = 0.75
    rng = random.Random(51)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        boom = math.sin(2 * math.pi * (75.0 * math.exp(-t * 8) + 45.0) * t) * math.exp(-t * 10.0)
        latch = (rng.random() * 2 - 1) * math.exp(-t * 35.0) * 0.7
        out[i] = soft_clip(boom + latch, 1.8)
    return lowpass(out, 2200.0)


def make_squeaky_hinge() -> list[float]:
    dur = 1.4
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.08, 0.1, 0.85, 0.15)
        f = 720.0 + 380.0 * math.sin(2 * math.pi * 2.4 * t) + 60.0 * math.sin(2 * math.pi * 28.0 * t)
        p += f / SAMPLE_RATE
        out[i] = soft_clip(saw(p) * 0.6 + math.sin(2 * math.pi * p) * 0.4, 2.0) * env
    return bandpass(out, 450.0, 4000.0)


def make_intercom_buzz() -> list[float]:
    dur = 1.0
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.01, 0.02, 0.9, 0.03)
        out[i] = soft_clip(saw((120.0 * t) % 1.0) * 0.7 + square((240.0 * t) % 1.0, 0.3) * 0.3, 2.2) * env
    return bandpass(out, 150.0, 2500.0)


def make_mail_slot() -> list[float]:
    dur = 0.65
    rng = random.Random(61)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for hit_t, f in [(0.04, 1400.0), (0.19, 1050.0)]:
        s_i = int(hit_t * SAMPLE_RATE)
        for j in range(int(0.14 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            out[s_i + j] += (math.sin(2 * math.pi * f * lt) * 0.5 + (rng.random() * 2 - 1) * 0.5) * math.exp(-lt * 32.0)
    return bandpass(out, 350.0, 4500.0)


# --- Animals ---

def make_rooster() -> list[float]:
    # Er-er-er-ERRR!
    calls = [(0.0, 0.14, 620, 740), (0.18, 0.32, 680, 820), (0.36, 0.52, 740, 920), (0.56, 1.35, 960, 620)]
    dur = 1.45
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        for s_t, e_t, f0, f1 in calls:
            if s_t <= t <= e_t:
                lt = t - s_t
                ld = e_t - s_t
                env = adsr(lt, ld, 0.02, 0.04, 0.85, 0.06)
                f = f0 + (f1 - f0) * (lt / ld) + 18 * math.sin(2 * math.pi * 24 * lt)
                p += f / SAMPLE_RATE
                out[i] = soft_clip(saw(p) * 0.7 + math.sin(2 * math.pi * p * 2) * 0.3, 1.9) * env
    return bandpass(out, 450.0, 3800.0)


def make_frog() -> list[float]:
    dur = 1.1
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for s_t, e_t in [(0.04, 0.24), (0.38, 0.66)]:
        s_i = int(s_t * SAMPLE_RATE)
        ld = e_t - s_t
        p = 0.0
        for j in range(int(ld * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            env = adsr(lt, ld, 0.015, 0.03, 0.85, 0.04)
            f = 190.0 + 260.0 * (lt / ld)
            p += f / SAMPLE_RATE
            pulse = 0.5 + 0.5 * math.sin(2 * math.pi * 38.0 * lt)
            out[s_i + j] += soft_clip(saw(p) * pulse, 2.0) * env
    return bandpass(out, 180.0, 2200.0)


def make_cricket() -> list[float]:
    dur = 1.5
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for group_t in [0.05, 0.55, 1.05]:
        for k in range(4):
            s_i = int((group_t + k * 0.055) * SAMPLE_RATE)
            for j in range(int(0.032 * SAMPLE_RATE)):
                if s_i + j >= n:
                    break
                lt = j / SAMPLE_RATE
                env = math.sin(math.pi * lt / 0.032)
                out[s_i + j] += math.sin(2 * math.pi * 4350.0 * lt) * env
    return out


def make_cat_meow() -> list[float]:
    dur = 1.05
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.08, 0.12, 0.8, 0.22)
        f = 460.0 + 260.0 * math.sin(math.pi * (t / dur) ** 0.7) - 120.0 * (t / dur)
        p += f / SAMPLE_RATE
        out[i] = soft_clip(0.6 * saw(p) + 0.4 * math.sin(2 * math.pi * p * 2), 1.6) * env
    return bandpass(out, 350.0, 3400.0)


def make_duck_quack() -> list[float]:
    dur = 1.0
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for s_t in [0.05, 0.36, 0.64]:
        s_i = int(s_t * SAMPLE_RATE)
        ld = 0.21
        p = 0.0
        for j in range(int(ld * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            env = adsr(lt, ld, 0.015, 0.04, 0.75, 0.06)
            f = 340.0 - 70.0 * (lt / ld)
            p += f / SAMPLE_RATE
            out[s_i + j] += soft_clip(saw(p) * 0.8 + square(p * 2, 0.25) * 0.2, 2.4) * env
    return bandpass(out, 350.0, 2400.0)


def make_owl_hoot() -> list[float]:
    dur = 1.6
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for s_t, ld, f0 in [(0.05, 0.35, 390.0), (0.52, 0.22, 410.0), (0.82, 0.62, 370.0)]:
        s_i = int(s_t * SAMPLE_RATE)
        for j in range(int(ld * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            env = adsr(lt, ld, 0.06, 0.08, 0.8, 0.14)
            f = f0 - 25.0 * (lt / ld)
            out[s_i + j] += math.sin(2 * math.pi * f * lt) * env
    return lowpass(out, 1200.0)


def make_cow_moo() -> list[float]:
    dur = 1.8
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.18, 0.2, 0.85, 0.35)
        f = 135.0 + 22.0 * math.sin(math.pi * t / dur) - 18.0 * (t / dur)
        p += f / SAMPLE_RATE
        out[i] = soft_clip(saw(p) * 0.7 + math.sin(2 * math.pi * p) * 0.3, 1.8) * env
    return bandpass(out, 100.0, 950.0)


def make_dog_bark() -> list[float]:
    dur = 0.95
    rng = random.Random(123)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for s_t in [0.05, 0.42]:
        s_i = int(s_t * SAMPLE_RATE)
        ld = 0.24
        p = 0.0
        for j in range(int(ld * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            env = adsr(lt, ld, 0.01, 0.06, 0.5, 0.12)
            f = 320.0 * math.exp(-lt * 4.0) + 140.0
            p += f / SAMPLE_RATE
            out[s_i + j] += soft_clip(saw(p) * 0.75 + (rng.random() * 2 - 1) * 0.25, 2.1) * env
    return bandpass(out, 150.0, 2200.0)


def make_crow_caw() -> list[float]:
    dur = 1.2
    rng = random.Random(124)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for s_t in [0.05, 0.55]:
        s_i = int(s_t * SAMPLE_RATE)
        ld = 0.38
        p = 0.0
        for j in range(int(ld * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            env = adsr(lt, ld, 0.03, 0.06, 0.8, 0.1)
            f = 520.0 - 90.0 * (lt / ld) + 35.0 * math.sin(2 * math.pi * 42.0 * lt)
            p += f / SAMPLE_RATE
            out[s_i + j] += soft_clip(saw(p) * 0.8 + (rng.random() * 2 - 1) * 0.2, 2.3) * env
    return bandpass(out, 400.0, 3200.0)


def make_bee_buzz() -> list[float]:
    dur = 1.6
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.15, 0.1, 0.85, 0.2) * (0.65 + 0.35 * math.sin(2 * math.pi * 1.8 * t))
        f = 185.0 + 25.0 * math.sin(2 * math.pi * 1.4 * t)
        p += f / SAMPLE_RATE
        out[i] = soft_clip(saw(p) * 0.7 + square(p * 2, 0.3) * 0.3, 1.9) * env
    return bandpass(out, 160.0, 2600.0)


# --- Funny / Cartoon ---

def make_boing() -> list[float]:
    dur = 1.1
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 3.0)
        f = 160.0 + 380.0 * (1.0 - math.exp(-t * 8.0)) + 45.0 * math.sin(2 * math.pi * 16.0 * t) * math.exp(-t * 2.0)
        p += f / SAMPLE_RATE
        out[i] = (0.7 * math.sin(2 * math.pi * p) + 0.3 * tri(p)) * env
    return out


def make_slide_whistle(up: bool = True) -> list[float]:
    dur = 0.95
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.03, 0.05, 0.85, 0.1)
        prog = t / dur
        f = (420.0 + 1350.0 * (prog ** 1.3)) if up else (1750.0 - 1300.0 * (prog ** 0.9))
        p += f / SAMPLE_RATE
        out[i] = (0.85 * math.sin(2 * math.pi * p) + 0.15 * math.sin(4 * math.pi * p)) * env
    return out


def make_sad_trombone() -> list[float]:
    notes = [(0.0, 0.34, 311.13, 0), (0.38, 0.72, 293.66, 0), (0.76, 1.10, 277.18, 0), (1.14, 2.05, 261.63, -35)]
    dur = 2.1
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        for s_t, e_t, f0, drop in notes:
            if s_t <= t <= e_t:
                lt = t - s_t
                ld = e_t - s_t
                env = adsr(lt, ld, 0.03, 0.05, 0.8, 0.08)
                vib = 5.0 * math.sin(2 * math.pi * 6.0 * lt) if drop < 0 else 0.0
                f = f0 + drop * (lt / ld) + vib
                p += f / SAMPLE_RATE
                out[i] = soft_clip(saw(p) * 0.65 + math.sin(2 * math.pi * p) * 0.35, 1.6) * env
    return lowpass(out, 2100.0)


def make_rimshot() -> list[float]:
    # Ba-dum-tss!
    dur = 1.0
    rng = random.Random(201)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for hit_t, f, noise_amt in [(0.04, 195.0, 0.55), (0.20, 155.0, 0.45)]:
        s_i = int(hit_t * SAMPLE_RATE)
        for j in range(int(0.14 * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            out[s_i + j] += (math.sin(2 * math.pi * f * lt) * math.exp(-lt * 24) + (rng.random() * 2 - 1) * noise_amt * math.exp(-lt * 45))
    # Crash tss
    s_i = int(0.38 * SAMPLE_RATE)
    for j in range(n - s_i):
        lt = j / SAMPLE_RATE
        out[s_i + j] += (rng.random() * 2 - 1) * math.exp(-lt * 4.5) * 0.65
    return out


def make_pop_cork() -> list[float]:
    dur = 0.45
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 28.0)
        f = 280.0 + 950.0 * (1.0 - math.exp(-t * 45.0))
        p += f / SAMPLE_RATE
        out[i] = math.sin(2 * math.pi * p) * env
    return out


def make_bonk() -> list[float]:
    dur = 0.55
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 14.0)
        f = 340.0 * math.exp(-t * 10.0) + 145.0
        p += f / SAMPLE_RATE
        out[i] = soft_clip(tri(p) * 0.7 + math.sin(2 * math.pi * p) * 0.3, 1.5) * env
    return out


def make_splat() -> list[float]:
    dur = 0.65
    rng = random.Random(202)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 8.0)
        f = 220.0 * math.exp(-t * 6.0) + 70.0
        p += f / SAMPLE_RATE
        wet = (rng.random() * 2 - 1) * 0.7 + saw(p) * 0.4
        out[i] = soft_clip(wet, 2.0) * env
    return bandpass(out, 120.0, 1800.0)


def make_whip_crack() -> list[float]:
    dur = 0.55
    rng = random.Random(203)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        if t < 0.16:
            f = 250.0 + 2200.0 * (t / 0.16)
            p += f / SAMPLE_RATE
            out[i] = (rng.random() * 2 - 1) * 0.3 * (t / 0.16) + math.sin(2 * math.pi * p) * 0.2
        else:
            lt = t - 0.16
            out[i] = (rng.random() * 2 - 1) * math.exp(-lt * 32.0) * 1.2
    return bandpass(out, 250.0, 6500.0)


def make_whoosh() -> list[float]:
    dur = 0.75
    rng = random.Random(204)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.sin(math.pi * t / dur) ** 1.5
        out[i] = (rng.random() * 2 - 1) * env
    return bandpass(out, 250.0, 2600.0)


# --- Harmless Spooky ---

def make_ghost_wail() -> list[float]:
    dur = 2.1
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.35, 0.2, 0.8, 0.55)
        f = 420.0 + 180.0 * math.sin(math.pi * t / dur) + 22.0 * math.sin(2 * math.pi * 4.5 * t)
        p += f / SAMPLE_RATE
        out[i] = (0.8 * math.sin(2 * math.pi * p) + 0.2 * math.sin(4 * math.pi * p)) * env
    return lowpass(out, 1800.0)


def make_creaky_floor() -> list[float]:
    dur = 1.5
    rng = random.Random(301)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for k in range(18):
        t0 = 0.05 + k * 0.065 + 0.02 * math.sin(k * 1.7)
        s_i = int(t0 * SAMPLE_RATE)
        for j in range(int(0.04 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            f = 240.0 + (k % 5) * 35.0
            out[s_i + j] += (saw((f * lt) % 1.0) * 0.6 + (rng.random() * 2 - 1) * 0.4) * math.exp(-lt * 65.0)
    return bandpass(out, 160.0, 2200.0)


def make_haunted_organ() -> list[float]:
    dur = 2.4
    freqs = [146.83, 174.61, 220.0, 277.18]  # D minor + maj7 eerie
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.15, 0.2, 0.85, 0.6)
        vib = 1.0 + 0.006 * math.sin(2 * math.pi * 5.0 * t)
        s = sum(0.25 * (math.sin(2 * math.pi * f * vib * t) + 0.4 * math.sin(4 * math.pi * f * vib * t)) for f in freqs)
        out[i] = soft_clip(s, 1.4) * env
    return lowpass(out, 2400.0)


def make_thunder() -> list[float]:
    dur = 2.6
    rng = random.Random(302)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        crack = math.exp(-t * 14.0) * 0.9
        rumble = adsr(t, dur, 0.05, 0.3, 0.55, 1.1) * (0.7 + 0.3 * math.sin(2 * math.pi * 2.5 * t))
        out[i] = (rng.random() * 2 - 1) * (crack + rumble)
    return lowpass(out, 420.0)


def make_wind_howl() -> list[float]:
    dur = 2.4
    rng = random.Random(303)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.4, 0.2, 0.8, 0.6)
        f = 260.0 + 140.0 * math.sin(math.pi * t / dur)
        p += f / SAMPLE_RATE
        out[i] = ((rng.random() * 2 - 1) * 0.65 + math.sin(2 * math.pi * p) * 0.25) * env
    return bandpass(out, 180.0, 1200.0)


def make_theremin() -> list[float]:
    dur = 2.0
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.18, 0.1, 0.85, 0.3)
        f = 580.0 + 240.0 * math.sin(2 * math.pi * 1.2 * t) + 28.0 * math.sin(2 * math.pi * 6.5 * t)
        p += f / SAMPLE_RATE
        out[i] = math.sin(2 * math.pi * p) * env
    return out


def make_witch_cackle() -> list[float]:
    dur = 1.5
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for k in range(6):
        s_t = 0.04 + k * 0.22
        s_i = int(s_t * SAMPLE_RATE)
        ld = 0.15
        for j in range(int(ld * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            env = adsr(lt, ld, 0.015, 0.03, 0.8, 0.04)
            f = (760.0 - k * 35.0) - 180.0 * (lt / ld)
            p += f / SAMPLE_RATE
            out[s_i + j] += soft_clip(saw(p) * 0.7 + math.sin(2 * math.pi * p) * 0.3, 2.0) * env
    return bandpass(out, 450.0, 3400.0)


def make_chains() -> list[float]:
    dur = 1.4
    rng = random.Random(304)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for k in range(6):
        s_i = int((0.05 + k * 0.21) * SAMPLE_RATE)
        for j in range(int(0.18 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            ring = math.sin(2 * math.pi * 1650 * lt) * 0.4 + math.sin(2 * math.pi * 2730 * lt) * 0.4
            clank = (rng.random() * 2 - 1) * 0.5
            out[s_i + j] += (ring + clank) * math.exp(-lt * 22.0)
    return bandpass(out, 600.0, 6000.0)


# --- Misc ---

def make_cash_register() -> list[float]:
    dur = 1.2
    rng = random.Random(401)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    # Drawer clack
    for j in range(int(0.08 * SAMPLE_RATE)):
        lt = j / SAMPLE_RATE
        out[j] += (rng.random() * 2 - 1) * math.exp(-lt * 55.0) * 0.6
    # Cha-ching bell
    for start, f in [(0.12, 2093.0), (0.24, 2637.0)]:
        s_i = int(start * SAMPLE_RATE)
        for j in range(n - s_i):
            lt = j / SAMPLE_RATE
            out[s_i + j] += (math.sin(2 * math.pi * f * lt) + 0.35 * math.sin(2 * math.pi * f * 2.0 * lt)) * math.exp(-lt * 4.5)
    return out


def make_buzzer() -> list[float]:
    dur = 1.0
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = adsr(t, dur, 0.01, 0.03, 0.9, 0.05)
        out[i] = soft_clip(saw((110 * t) % 1.0) * 0.5 + saw((116 * t) % 1.0) * 0.5, 2.2) * env
    return lowpass(out, 2200.0)


def make_microwave_beep() -> list[float]:
    dur = 1.35
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for s_t in [0.04, 0.46, 0.88]:
        s_i = int(s_t * SAMPLE_RATE)
        for j in range(int(0.22 * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            env = adsr(lt, 0.22, 0.005, 0.01, 0.9, 0.02)
            out[s_i + j] += math.sin(2 * math.pi * 2048.0 * lt) * env
    return out


def make_bubble_wrap() -> list[float]:
    dur = 1.2
    rng = random.Random(402)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for k, pt in enumerate([0.05, 0.19, 0.28, 0.45, 0.62, 0.74, 0.91]):
        s_i = int(pt * SAMPLE_RATE)
        f0 = 420.0 + (k % 4) * 140.0
        for j in range(int(0.05 * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            f = f0 + 700.0 * (1.0 - math.exp(-lt * 90.0))
            out[s_i + j] += (math.sin(2 * math.pi * f * lt) * 0.7 + (rng.random() * 2 - 1) * 0.3) * math.exp(-lt * 75.0)
    return out


def make_typewriter() -> list[float]:
    dur = 1.3
    rng = random.Random(403)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for k in range(6):
        s_i = int((0.04 + k * 0.09) * SAMPLE_RATE)
        for j in range(int(0.03 * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            out[s_i + j] += (rng.random() * 2 - 1) * math.exp(-lt * 120.0) * 0.7
    # Ding!
    s_i = int(0.62 * SAMPLE_RATE)
    for j in range(n - s_i):
        lt = j / SAMPLE_RATE
        out[s_i + j] += math.sin(2 * math.pi * 2489.0 * lt) * math.exp(-lt * 5.0)
    return out


def make_old_phone() -> list[float]:
    dur = 1.8
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for burst_t in [0.04, 0.92]:
        s_i = int(burst_t * SAMPLE_RATE)
        for j in range(int(0.62 * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            bell = math.sin(2 * math.pi * 1580.0 * lt) + 0.6 * math.sin(2 * math.pi * 2340.0 * lt)
            hammer = abs(math.sin(2 * math.pi * 18.0 * lt))
            out[s_i + j] += bell * hammer * adsr(lt, 0.62, 0.01, 0.02, 0.9, 0.04)
    return bandpass(out, 600.0, 5000.0)


def make_camera_shutter() -> list[float]:
    dur = 0.45
    rng = random.Random(404)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for t0 in [0.03, 0.14]:
        s_i = int(t0 * SAMPLE_RATE)
        for j in range(int(0.05 * SAMPLE_RATE)):
            lt = j / SAMPLE_RATE
            out[s_i + j] += ((rng.random() * 2 - 1) * 0.7 + math.sin(2 * math.pi * 1800 * lt) * 0.3) * math.exp(-lt * 85.0)
    return bandpass(out, 400.0, 6000.0)


# --- Bonus Pack ---

def make_arcade_powerup() -> list[float]:
    notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
    dur = 0.85
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    step = 0.1
    for idx, f in enumerate(notes):
        s_i = int(idx * step * SAMPLE_RATE)
        for j in range(int(0.18 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            out[s_i + j] += square((f * lt) % 1.0, 0.5) * adsr(lt, 0.18, 0.005, 0.02, 0.7, 0.04) * 0.5
    return lowpass(out, 5000.0)


def make_laser_pew() -> list[float]:
    dur = 0.55
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        f = 1600.0 * math.exp(-t * 7.5) + 180.0
        p += f / SAMPLE_RATE
        out[i] = math.sin(2 * math.pi * p) * adsr(t, dur, 0.005, 0.05, 0.7, 0.15)
    return out


def make_ufo_wobble() -> list[float]:
    dur = 1.6
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    p = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        f = 460.0 + 180.0 * math.sin(2 * math.pi * 6.5 * t)
        p += f / SAMPLE_RATE
        out[i] = (0.7 * math.sin(2 * math.pi * p) + 0.3 * tri(p)) * adsr(t, dur, 0.15, 0.1, 0.85, 0.25)
    return out


def make_sonar_ping() -> list[float]:
    dur = 1.5
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        out[i] = math.sin(2 * math.pi * 1318.5 * t) * (1.0 - math.exp(-t * 180.0)) * math.exp(-t * 3.0)
    return out


def make_gong() -> list[float]:
    dur = 2.5
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    ratios = [1.0, 1.41, 1.73, 2.23, 2.81]
    for i in range(n):
        t = i / SAMPLE_RATE
        s = sum(math.sin(2 * math.pi * 145.0 * r * t) * math.exp(-t * (1.2 + idx * 0.5)) for idx, r in enumerate(ratios))
        out[i] = soft_clip(s * 0.3, 1.5)
    return lowpass(out, 3200.0)


def make_harp_gliss() -> list[float]:
    notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 1046.5]
    dur = 1.5
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for idx, f in enumerate(notes):
        s_i = int(idx * 0.075 * SAMPLE_RATE)
        for j in range(n - s_i):
            lt = j / SAMPLE_RATE
            out[s_i + j] += math.sin(2 * math.pi * f * lt) * math.exp(-lt * 3.8) * 0.4
    return out


def make_drum_roll() -> list[float]:
    dur = 1.6
    rng = random.Random(501)
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    for k in range(28):
        s_i = int((0.04 + k * 0.048) * SAMPLE_RATE)
        amp = 0.35 + 0.65 * (k / 27.0)
        for j in range(int(0.06 * SAMPLE_RATE)):
            if s_i + j >= n:
                break
            lt = j / SAMPLE_RATE
            out[s_i + j] += ((rng.random() * 2 - 1) * 0.7 + math.sin(2 * math.pi * 175 * lt) * 0.3) * math.exp(-lt * 45.0) * amp
    # Final crash
    s_i = int(1.38 * SAMPLE_RATE)
    for j in range(n - s_i):
        lt = j / SAMPLE_RATE
        out[s_i + j] += (rng.random() * 2 - 1) * math.exp(-lt * 5.0)
    return out


def build_catalog():
    """Return list of (id, label, category, icon, isBonusPack, samples)."""
    items = [
        # 1. Air Horns (9)
        ("airhorn_stadium", "Stadium Air Horn", "air-horns", "megaphone-outline", False, make_air_horn(466.16, 493.88, 1.6, [(0.0, 1.55)])),
        ("airhorn_double", "Double Blast Horn", "air-horns", "megaphone-outline", False, make_air_horn(440.0, 466.16, 1.3, [(0.0, 0.42), (0.56, 1.25)])),
        ("airhorn_triple", "Triple Party Horn", "air-horns", "megaphone-outline", False, make_air_horn(523.25, 554.37, 1.4, [(0.0, 0.25), (0.35, 0.60), (0.72, 1.35)])),
        ("airhorn_foghorn", "Boat Foghorn", "air-horns", "boat-outline", False, make_foghorn()),
        ("airhorn_bike", "Bike Squeeze Horn", "air-horns", "bicycle-outline", False, make_bike_horn()),
        ("airhorn_kazoo", "Party Kazoo", "air-horns", "musical-notes-outline", False, make_kazoo()),
        ("airhorn_fanfare", "Brass Fanfare", "air-horns", "trophy-outline", False, make_fanfare()),
        ("airhorn_clown", "Clown Honk", "air-horns", "happy-outline", False, make_clown_honk()),
        ("airhorn_train", "Train Whistle", "air-horns", "train-outline", False, make_train_horn()),
        ("airhorn_vuvuzela", "Vuvuzela Buzz", "air-horns", "radio-outline", False, make_vuvuzela()),

        # 2. Haircut / Clipper (8)
        ("haircut_clipper", "Electric Clipper", "haircut", "cut-outline", False, make_clipper_loop(118.0, 2.0, False, 10)),
        ("haircut_buzz_sweep", "Buzz Cut Sweep", "haircut", "cut-outline", False, make_clipper_loop(132.0, 2.0, True, 11)),
        ("haircut_trimmer", "Beard Trimmer", "haircut", "cut-outline", False, make_clipper_loop(152.0, 1.8, False, 12)),
        ("haircut_shaver", "Foil Shaver", "haircut", "flash-outline", False, make_clipper_loop(210.0, 1.6, False, 13)),
        ("haircut_scissors", "Scissors Snip", "haircut", "cut-outline", False, make_scissors_snip()),
        ("haircut_razor", "Razor Scrape", "haircut", "remove-outline", False, make_razor_scrape()),
        ("haircut_comb", "Comb Tap", "haircut", "reorder-four-outline", False, make_comb_tap()),
        ("haircut_dryer", "Hair Dryer", "haircut", "wind-outline" if False else "thunderstorm-outline", False, make_hair_dryer()),

        # 3. Doorbell / Knock (10)
        ("doorbell_dingdong", "Classic Ding-Dong", "doorbell", "notifications-outline", False, make_chime([(0.02, 783.99, 2.4), (0.48, 659.25, 1.8)], 1.7)),
        ("doorbell_retro", "Retro Chime", "doorbell", "notifications-outline", False, make_chime([(0.02, 987.77, 2.8), (0.32, 783.99, 2.0)], 1.5)),
        ("doorbell_westminster", "Westminster Bell", "doorbell", "home-outline", False, make_chime([(0.02, 659.25, 2.5), (0.34, 587.33, 2.5), (0.66, 523.25, 2.5), (0.98, 392.0, 1.5)], 2.1)),
        ("doorbell_rapid_knock", "Rapid Wood Knock", "doorbell", "hand-left-outline", False, make_knock([0.04, 0.22, 0.40], 145.0, 0.85, 21)),
        ("doorbell_heavy_knock", "Heavy Fist Knock", "doorbell", "hand-right-outline", False, make_knock([0.05, 0.34, 0.63], 95.0, 1.05, 22)),
        ("doorbell_hollow_tap", "Hollow Door Tap", "doorbell", "enter-outline", False, make_knock([0.04, 0.16, 0.28, 0.40], 210.0, 0.75, 23)),
        ("doorbell_slam", "Door Slam", "doorbell", "exit-outline", False, make_door_slam()),
        ("doorbell_hinge", "Squeaky Hinge", "doorbell", "key-outline", False, make_squeaky_hinge()),
        ("doorbell_intercom", "Intercom Buzz", "doorbell", "call-outline", False, make_intercom_buzz()),
        ("doorbell_mailslot", "Mail Slot Clack", "doorbell", "mail-outline", False, make_mail_slot()),

        # 4. Animals (10)
        ("animal_rooster", "Rooster Crow", "animals", "sunny-outline", False, make_rooster()),
        ("animal_frog", "Frog Ribbit", "animals", "leaf-outline", False, make_frog()),
        ("animal_cricket", "Cricket Chirp", "animals", "bug-outline", False, make_cricket()),
        ("animal_cat", "Cat Meow", "animals", "paw-outline", False, make_cat_meow()),
        ("animal_duck", "Duck Quack", "animals", "water-outline", False, make_duck_quack()),
        ("animal_owl", "Owl Hoot", "animals", "moon-outline", False, make_owl_hoot()),
        ("animal_cow", "Cow Moo", "animals", "nutrition-outline", False, make_cow_moo()),
        ("animal_dog", "Dog Bark", "animals", "paw-outline", False, make_dog_bark()),
        ("animal_crow", "Crow Caw", "animals", "cloudy-outline", False, make_crow_caw()),
        ("animal_bee", "Bee Buzz", "animals", "bug-outline", False, make_bee_buzz()),

        # 5. Funny / Cartoon (10)
        ("cartoon_boing", "Boing Spring", "cartoon", "sparkles-outline", False, make_boing()),
        ("cartoon_slide_up", "Slide Whistle Up", "cartoon", "arrow-up-circle-outline", False, make_slide_whistle(True)),
        ("cartoon_slide_down", "Slide Whistle Down", "cartoon", "arrow-down-circle-outline", False, make_slide_whistle(False)),
        ("cartoon_trombone", "Sad Trombone", "cartoon", "sad-outline", False, make_sad_trombone()),
        ("cartoon_rimshot", "Ba-Dum-Tss", "cartoon", "disc-outline", False, make_rimshot()),
        ("cartoon_cork", "Pop Cork", "cartoon", "wine-outline", False, make_pop_cork()),
        ("cartoon_bonk", "Cartoon Bonk", "cartoon", "hammer-outline", False, make_bonk()),
        ("cartoon_splat", "Splat Squish", "cartoon", "color-fill-outline", False, make_splat()),
        ("cartoon_whip", "Whip Crack", "cartoon", "flash-outline", False, make_whip_crack()),
        ("cartoon_whoosh", "Fast Whoosh", "cartoon", "paper-plane-outline", False, make_whoosh()),

        # 6. Harmless Spooky (8)
        ("spooky_ghost", "Ghostly Wail", "spooky", "skull-outline", False, make_ghost_wail()),
        ("spooky_floor", "Creaky Floor", "spooky", "footsteps-outline", False, make_creaky_floor()),
        ("spooky_organ", "Haunted Organ", "spooky", "musical-note-outline", False, make_haunted_organ()),
        ("spooky_thunder", "Thunder Rumble", "spooky", "thunderstorm-outline", False, make_thunder()),
        ("spooky_wind", "Wind Howl", "spooky", "cloud-outline", False, make_wind_howl()),
        ("spooky_theremin", "Eerie Theremin", "spooky", "planet-outline", False, make_theremin()),
        ("spooky_cackle", "Witch Cackle", "spooky", "flame-outline", False, make_witch_cackle()),
        ("spooky_chains", "Chains Clank", "spooky", "link-outline", False, make_chains()),

        # 7. Misc (8)
        ("misc_cash", "Cash Register", "misc", "cash-outline", False, make_cash_register()),
        ("misc_buzzer", "Wrong Buzzer", "misc", "close-circle-outline", False, make_buzzer()),
        ("misc_correct", "Correct Ding", "misc", "checkmark-circle-outline", False, make_chime([(0.02, 1046.5, 3.0), (0.16, 1318.5, 2.2)], 1.0)),
        ("misc_microwave", "Microwave Beep", "misc", "timer-outline", False, make_microwave_beep()),
        ("misc_bubblewrap", "Bubble Wrap", "misc", "ellipse-outline", False, make_bubble_wrap()),
        ("misc_typewriter", "Typewriter Ding", "misc", "document-text-outline", False, make_typewriter()),
        ("misc_phone", "Old Phone Ring", "misc", "call-outline", False, make_old_phone()),
        ("misc_camera", "Camera Shutter", "misc", "camera-outline", False, make_camera_shutter()),

        # Bonus Pack (8, optional rewarded unlock)
        ("bonus_powerup", "Arcade Powerup", "misc", "game-controller-outline", True, make_arcade_powerup()),
        ("bonus_laser", "Laser Pew", "cartoon", "rocket-outline", True, make_laser_pew()),
        ("bonus_ufo", "UFO Wobble", "spooky", "planet-outline", True, make_ufo_wobble()),
        ("bonus_sonar", "Submarine Ping", "misc", "locate-outline", True, make_sonar_ping()),
        ("bonus_boxing", "Boxing Bell", "air-horns", "alarm-outline", True, make_chime([(0.02, 1174.66, 2.2), (0.18, 1174.66, 2.2), (0.34, 1174.66, 1.8)], 1.5)),
        ("bonus_gong", "Temple Gong", "misc", "radio-button-on-outline", True, make_gong()),
        ("bonus_harp", "Harp Glissando", "cartoon", "sparkles-outline", True, make_harp_gliss()),
        ("bonus_drumroll", "Drum Roll", "cartoon", "pulse-outline", True, make_drum_roll()),
    ]
    return items


def write_wav(path: Path, samples: list[float]) -> None:
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        pcm = bytearray()
        for s in samples:
            val = int(clamp(s) * 32767.0)
            pcm.extend(struct.pack("<h", val))
        wf.writeframes(bytes(pcm))


def main() -> None:
    SOUNDS_DIR.mkdir(parents=True, exist_ok=True)
    REQUIRES_TS_PATH.parent.mkdir(parents=True, exist_ok=True)

    catalog = build_catalog()
    manifest = []
    require_lines = [
        "// Auto-generated by scripts/generate-sounds.py — do not edit manually.",
        "export const SOUND_REQUIRES: Record<string, number> = {",
    ]

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        for sid, label, category, icon, is_bonus, raw_samples in catalog:
            norm = normalize_and_fade(raw_samples)
            wav_path = tmp / f"{sid}.wav"
            mp3_path = SOUNDS_DIR / f"{sid}.mp3"
            write_wav(wav_path, norm)

            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(wav_path),
                    "-ac",
                    "1",
                    "-ar",
                    "44100",
                    "-b:a",
                    "64k",
                    str(mp3_path),
                ],
                check=True,
            )

            dur_ms = int(round(len(norm) / SAMPLE_RATE * 1000))
            size_bytes = mp3_path.stat().st_size
            sha256 = hashlib.sha256(mp3_path.read_bytes()).hexdigest()

            manifest.append(
                {
                    "id": sid,
                    "label": label,
                    "category": category,
                    "icon": icon,
                    "assetPath": f"assets/sounds/{sid}.mp3",
                    "durationMs": dur_ms,
                    "fileSizeBytes": size_bytes,
                    "format": "mp3",
                    "isBonusPack": is_bonus,
                    "license": "CC0-1.0 / Original Synthesis",
                    "attribution": "Original procedural synthesis by Weekend Studio",
                    "sourceUrl": "local://scripts/generate-sounds.py",
                    "sha256": sha256,
                }
            )
            require_lines.append(f"  '{sid}': require('@/assets/sounds/{sid}.mp3'),")

    require_lines.append("};")
    require_lines.append("")

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    REQUIRES_TS_PATH.write_text("\n".join(require_lines), encoding="utf-8")

    core_count = sum(1 for m in manifest if not m["isBonusPack"])
    total_kb = sum(m["fileSizeBytes"] for m in manifest) / 1024.0
    print(f"Generated {len(manifest)} sounds ({core_count} core free, {len(manifest) - core_count} bonus), total {total_kb:.1f} KB")


if __name__ == "__main__":
    main()
