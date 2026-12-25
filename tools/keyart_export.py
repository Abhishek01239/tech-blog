"""Saves finished renders from tools/keyart.py as the site's WebP masters: keyart_export.py RENDER_DIR"""
import sys
from pathlib import Path
from PIL import Image
out = Path(__file__).resolve().parent.parent / 'static/images/games'
for f in sorted(Path(sys.argv[1]).glob('*.png')):
    name, _, kind = f.stem.rpartition('-')
    if kind in ('square', 'wide'): Image.open(f).convert('RGB').save(out / f'{name}{"-wide" if kind == "wide" else ""}.webp', quality=88, method=6)
