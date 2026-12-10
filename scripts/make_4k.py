#!/usr/bin/env python3
"""Make a 4K copy of every laptop/desktop wallpaper that doesn't have one yet.

For each landscape JPG/PNG under static/images/wallpapers/ (skipping the phone/
folder, portrait images and files that are already 4K or larger), this writes
<name>-4k.jpg next to it:

  1. Upscale 2x with Real-ESRGAN (RealESRGAN_x2plus) on CPU via spandrel/torch,
     in overlapping tiles so memory stays low on a GitHub runner.
  2. Resize/crop to exactly 3840x2160 with Lanczos.
  3. Save a progressive JPEG, quality 90.

The 4K files are AI-upscaled, not native 4K; the site labels them that way.
Phone wallpapers are uploaded separately to static/images/wallpapers/phone/ and are
never touched by this script. Images that already have a -4k copy are skipped.

Usage:
  python scripts/make_4k.py                  # everything missing a 4K copy
  python scripts/make_4k.py path/to/one.jpg  # specific files
  MODEL_PATH=...  .pth weights (default: models/RealESRGAN_x2plus.pth)
"""
import os
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps
from spandrel import ModelLoader

ROOT = Path(__file__).resolve().parent.parent
WALL_DIR = ROOT / "static" / "images" / "wallpapers"
MODEL_PATH = Path(os.environ.get("MODEL_PATH", ROOT / "models" / "RealESRGAN_x2plus.pth"))
TILE = int(os.environ.get("TILE", "384"))  # input-pixel tile size
PAD = 16                                    # overlap so tile seams don't show
DESKTOP = (3840, 2160)
VARIANT_SUFFIXES = ("-4k", "-phone")
PHONE_DIR = WALL_DIR / "phone"


def is_original(p: Path) -> bool:
    return p.suffix.lower() in (".jpg", ".jpeg", ".png") and not p.stem.endswith(VARIANT_SUFFIXES)


def variant(p: Path, suffix: str) -> Path:
    return p.with_name(f"{p.stem}{suffix}.jpg")


def needs_4k(p: Path) -> bool:
    if not is_original(p) or PHONE_DIR in p.parents or variant(p, "-4k").exists():
        return False
    with Image.open(p) as im:
        w, h = im.size
    return w > h and w < DESKTOP[0]  # landscape and smaller than 4K


def targets(args):
    if args:
        return [Path(a).resolve() for a in args]
    return [p for p in sorted(WALL_DIR.rglob("*")) if needs_4k(p)]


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


def save(img: Image.Image, path: Path, q: int):
    img.save(path, "JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0")


def main():
    todo = targets(sys.argv[1:])
    if not todo:
        print("Every laptop wallpaper already has a 4K copy. Nothing to do.")
        return
    if not MODEL_PATH.exists():
        sys.exit(f"Model weights not found at {MODEL_PATH}")
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    desc = ModelLoader().load_from_file(str(MODEL_PATH)).eval()
    print(f"{len(todo)} wallpaper(s) to upscale with {MODEL_PATH.name}")
    for p in todo:
        start = time.time()
        src = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        big = upscale(desc, src)
        d = variant(p, "-4k")
        save(desktop_version(big), d, 90)
        print(f"  {p.name} {src.size[0]}x{src.size[1]} -> {d.name} ({d.stat().st_size // 1024} KB) "
              f"in {time.time() - start:.0f}s", flush=True)


if __name__ == "__main__":
    main()
