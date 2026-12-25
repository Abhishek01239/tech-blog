"""Saves finished renders from tools/keyart.py as the site's WebP masters: keyart_export.py RENDER_DIR"""
import sys
from pathlib import Path
from PIL import Image
SIZE = {'wide': (1600, 1000), 'tall': (960, 1280), 'feature': (2400, 1200)}
out = Path(__file__).resolve().parent.parent / 'static/images/games'
for f in sorted(Path(sys.argv[1]).glob('*.png')):
    name, _, kind = f.stem.rpartition('-')
    if kind in SIZE: Image.open(f).convert('RGB').resize(SIZE[kind], Image.LANCZOS).save(out / f'{name}{"" if kind == "wide" else "-" + kind}.webp', quality=86, method=6)
