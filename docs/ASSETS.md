# Audio & Brand Assets

## Audio Library (`assets/sounds/`)

All 72 bundled audio clips (64 core free + 8 optional bonus pack) are original procedural DSP syntheses generated deterministically by [scripts/generate-sounds.py](../scripts/generate-sounds.py) and encoded to mono 44.1 kHz 64 kbps MP3 via `ffmpeg`.

- **Total audio size:** 809.3 KB across 72 clips.
- **Normalization:** Conservatively normalized to `-3.0 dBFS` peak with 8 ms fade-in/out and low-pass filtered below 9.5 kHz (no clipping, no ultrasonic/painful frequencies).
- **License:** `CC0-1.0 / Original Synthesis` by Weekend Studio. No third-party copyrighted recordings, celebrity voices, recognizable songs, or emergency sirens.
- **Manifest:** [assets/sounds/manifest.json](../assets/sounds/manifest.json)
- **Static Metro Requires:** [src/features/sounds/soundRequires.ts](../src/features/sounds/soundRequires.ts)
- **Validation:** Run `npm run validate:assets` to verify >= 50 core clips, all 7 categories, valid MP3 headers, durations, and unique SHA-256 hashes.

## Category Breakdown

| Category | Core Free Count | Bonus Pack |
| --- | ---: | ---: |
| Air Horns (`air-horns`) | 10 | 1 |
| Haircut / Clipper (`haircut`) | 8 | 0 |
| Doorbell / Knock (`doorbell`) | 10 | 0 |
| Animals (`animals`) | 10 | 0 |
| Funny / Cartoon (`cartoon`) | 10 | 3 |
| Harmless Spooky (`spooky`) | 8 | 1 |
| Misc (`misc`) | 8 | 3 |
| **Total** | **64** | **8** |

## Brand & Store Graphics

Generated deterministically by [scripts/generate-brand-assets.py](../scripts/generate-brand-assets.py):

- `assets/images/icon.png` (1024x1024)
- `assets/images/android-icon-foreground.png` (1024x1024)
- `assets/images/android-icon-background.png` (1024x1024)
- `assets/images/android-icon-monochrome.png` (1024x1024)
- `assets/images/splash-icon.png` (512x512)
- `assets/images/favicon.png` (64x64)
- `assets/store/feature-graphic.png` (1024x500)
