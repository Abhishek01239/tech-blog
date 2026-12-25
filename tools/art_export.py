"""Saves finished renders from tools/art.py as the site's WebP masters: art_export.py RENDER_DIR"""
import sys
from pathlib import Path
from PIL import Image
out = Path(__file__).resolve().parent.parent / 'static/images'; (out / 'ui').mkdir(exist_ok=True)
for f in sorted(Path(sys.argv[1]).glob('*.png')):
    name, _, kind = f.stem.rpartition('-'); im = Image.open(f)
    if kind == 'cut': im = im.resize((720, round(720 * im.height / im.width)) if name != 'portal' else (1000, 850), Image.LANCZOS)
    im.save(out / ('ui/portal.webp' if name == 'portal' else f'games/{name}{"" if kind == "wide" else "-" + kind}.webp'), quality=90, method=6)
