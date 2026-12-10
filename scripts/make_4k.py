#!/usr/bin/env python3
"""Make device versions of every wallpaper that doesn't have them yet.

For each JPG/PNG under static/images/wallpapers/ (the original, e.g. golden-peak.jpg),
this writes two files next to it:

  <name>-4k.jpg     3840x2160 desktop/laptop version (2160x3840 if the original is portrait)
  <name>-phone.jpg  1440x2560 portrait phone version (9:16)

How:
  1. Upscale 2x with Real-ESRGAN (RealESRGAN_x2plus) on CPU via spandrel/torch,
     in overlapping tiles so memory stays low on a GitHub runner.
  2. Desktop: resize/crop to exactly 3840x2160 with Lanczos.
  3. Phone: pick the most detailed 9:16 window of the upscaled image (so the
     subject - a peak, a tree, a planet - stays in frame), then resize to 1440x2560.
  4. Save progressive JPEGs, quality 90 (desktop) / 88 (phone).

The 4K files are AI-upscaled, not native 4K; the site labels them that way.
Files that already have both versions are skipped, so re-running is cheap.

Usage:
  python scripts/make_4k.py                  # everything missing a version
  python scripts/make_4k.py path/to/one.jpg  # specific files
  MODEL_PATH=...  .pth weights (default: models/RealESRGAN_x2plus.pth)
"""
import os
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageFilter, ImageOps
from spandrel import ModelLoader

ROOT = Path(__file__).resolve().parent.parent
WALL_DIR = ROOT / "static" / "images" / "wallpapers"
MODEL_PATH = Path(os.environ.get("MODEL_PATH", ROOT / "models" / "RealESRGAN_x2plus.pth"))
TILE = int(os.environ.get("TILE", "384"))  # input-pixel tile size
PAD = 16                                    # overlap so tile seams don't show
DESKTOP = (3840, 2160)
PHONE = (1440, 2560)
VARIANT_SUFFIXES = ("-4k", "-phone")


def is_original(p: Path) -> bool:
    return p.suffix.lower() in (".jpg", ".jpeg", ".png") and not p.stem.endswith(VARIANT_SUFFIXES)


def variant(p: Path, suffix: str) -> Path:
    return p.with_name(f"{p.stem}{suffix}.jpg")


def targets(args):
    if args:
        return [Path(a).resolve() for a in args]
    return [p for p in sorted(WALL_DIR.rglob("*")) if is_original(p)
            and not (variant(p, "-4k").exists() and variant(p, "-phone").exists())]


def upscale(desc, img: Image.Image) -> Image.Image:
    """Run the model tile by tile and stitch the result."""
    model, scale = desc.model, desc.scale
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    t = torch.from_numpy(arr).permute(2, 0, 1).unsqueeze(0)  # 1x3xHxW
    _, _, h, w = t.shape
    out = torch.zeros((1, 3, h * scale, w * scale))
    with torch.inference_mode():
        for y in range(0, h, TILE):
            for x in range(0, w, TILE):
                y0, x0 = max(y - PAD, 0), max(x - PAD, 0)
                y1, x1 = min(y + TILE + PAD, h), min(x + TILE + PAD, w)
                res = model(t[:, :, y0:y1, x0:x1])
                ty, tx = (y - y0) * scale, (x - x0) * scale
                th, tw = (min(y + TILE, h) - y) * scale, (min(x + TILE, w) - x) * scale
                out[:, :, y * scale:y * scale + th, x * scale:x * scale + tw] = res[:, :, ty:ty + th, tx:tx + tw]
    o = out.squeeze(0).clamp(0, 1).permute(1, 2, 0).numpy()
    return Image.fromarray((o * 255.0).round().astype(np.uint8))


def desktop_version(img: Image.Image) -> Image.Image:
    w, h = img.size
    size = DESKTOP if w >= h else DESKTOP[::-1]
    return ImageOps.fit(img, size, method=Image.LANCZOS)


def phone_version(img: Image.Image) -> Image.Image:
    """Crop the 9:16 window with the most detail (edges) in it, nudged toward the centre."""
    w, h = img.size
    ratio = PHONE[0] / PHONE[1]
    if w / h <= ratio:  # already tall enough: plain centre fit
        return ImageOps.fit(img, PHONE, method=Image.LANCZOS)
    cw = int(round(h * ratio))
    small_w = 512
    small = img.convert("L").resize((small_w, max(1, int(h * small_w / w))))
    energy = np.asarray(small.filter(ImageFilter.FIND_EDGES), dtype=np.float32).sum(axis=0)
    win = max(1, int(round(cw * small_w / w)))
    sums = np.convolve(energy, np.ones(win), mode="valid")
    centre = (len(sums) - 1) / 2
    bias = 1 - 0.25 * (np.abs(np.arange(len(sums)) - centre) / max(centre, 1))  # mild centre preference
    best = int(np.argmax(sums * bias))
    x0 = min(max(int(round(best * w / small_w)), 0), w - cw)
    return img.crop((x0, 0, x0 + cw, h)).resize(PHONE, Image.LANCZOS)


def save(img: Image.Image, path: Path, q: int):
    img.save(path, "JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0")


def main():
    todo = targets(sys.argv[1:])
    if not todo:
        print("Every wallpaper already has its 4K and phone versions. Nothing to do.")
        return
    if not MODEL_PATH.exists():
        sys.exit(f"Model weights not found at {MODEL_PATH}")
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    desc = ModelLoader().load_from_file(str(MODEL_PATH)).eval()
    print(f"{len(todo)} wallpaper(s) to process with {MODEL_PATH.name}")
    for p in todo:
        start = time.time()
        src = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        big = upscale(desc, src)
        d, ph = variant(p, "-4k"), variant(p, "-phone")
        save(desktop_version(big), d, 90)
        save(phone_version(big), ph, 88)
        print(f"  {p.name} {src.size[0]}x{src.size[1]} -> {d.name} ({d.stat().st_size // 1024} KB), "
              f"{ph.name} ({ph.stat().st_size // 1024} KB) in {time.time() - start:.0f}s", flush=True)


if __name__ == "__main__":
    main()
