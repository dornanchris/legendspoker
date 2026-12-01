"""Lincoln's mouth pieces, cut down to his mouth.

The face sheet's mouths were cut as patches of his face, chin and all, so every
mouth shape (each syllable he spoke, the smile, the tight lip, the sigh) laid
bare skin over the beard under his mouth: his beard went bald as he talked, a
hard edge where it began again. Each piece now keeps only where it differs
from the master head (the lips, the teeth, the opening, and the skin that hides
the master's own lips), never its skin over the master's beard, except round
an open mouth, whose lip may lie over it (the jaw drops). The `rest` piece is
emptied: it sat a little off the master's lips (a doubled lip between words),
and at rest the master's own mouth is the right one.

    python3 art-tools/lincoln_parts/mouth_clip.py

Reads the pieces as built (lincoln_rig/face/, and lincoln_rig/master.png) and
writes web/art/lincoln/mouth_*.png and their half-size copies, so it can be run
again. Run it after anything that rebuilds his face (seat_puppet.py,
pose_rig.py).
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(HERE, 'lincoln_rig')
OUT = os.path.join(ROOT, 'web', 'art', 'lincoln')
SHAPES = ['rest', 'ah', 'ee', 'oh', 'oo', 'm', 'f', 'l', 'smile', 'tight', 'sigh']


def lum(a):
    return a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114


m = np.asarray(Image.open(os.path.join(SRC, 'master.png')).convert('RGBA')).astype(float)
ml = lum(m)
beard = (ml < 75) & (m[..., 3] > 200)                    # the master's beard (and its dark outlines)
for n in SHAPES:
    p = np.asarray(Image.open(os.path.join(SRC, 'face', f'mouth_{n}.png')).convert('RGBA')).astype(float)
    pa, pl = p[..., 3] / 255, lum(p)
    diff = np.abs(p[..., :3] - m[..., :3]).max(-1) * pa
    skin = (pl > 85) & (p[..., 0] > p[..., 2] + 30) & (pl > ml + 20)   # the piece's skin, lighter than what it covers
    opening = ndimage.binary_opening((pl < 70) & (ml > 90) & (pa > .5), iterations=1)
    near = ndimage.binary_dilation(opening, iterations=9)  # an open mouth's lip may lie over the beard
    over = beard & skin & ~near
    keep = (diff > 30) & ~over
    keep = ndimage.binary_opening(keep, iterations=1)
    lab, k = ndimage.label(keep)
    if k:
        sizes = ndimage.sum(keep, lab, range(1, k + 1))
        keep = np.isin(lab, 1 + np.flatnonzero(sizes >= 40))
    keep = ndimage.binary_fill_holes(ndimage.binary_closing(keep, iterations=3))
    keep = ndimage.binary_dilation(keep, iterations=3) & ~over
    # over the beard keep only solid shapes, not the thin faded rim of the old patch
    keep = (keep & ~beard) | ndimage.binary_opening(keep & beard, iterations=3) | (keep & beard & near)
    q = p.copy()
    q[..., 3] = 0 if n == 'rest' else p[..., 3] * np.clip(ndimage.gaussian_filter(keep.astype(float), 1.2), 0, 1)
    im = Image.fromarray(q.astype(np.uint8))
    im.save(os.path.join(OUT, f'mouth_{n}.png'), optimize=True)
    im.resize((max(1, round(im.width / 2)), max(1, round(im.height / 2))), Image.LANCZOS).save(
        os.path.join(OUT, 'half', f'mouth_{n}.png'), optimize=True)
    print(n, int((q[..., 3] > 10).sum()), 'of', int((p[..., 3] > 10).sum()), 'px kept')
