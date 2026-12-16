"""The Revenant: the Stranger who came back (the owner's prestige: win the
finale, begin again, and this figure is yours). Made from the Stranger's
built images the way the AI was made from the Robot's, so it needs no new
drawing: every image of web/art/stranger/ is copied to web/art/revenant/
drained of colour and paled to ash, the coat, hat and gloves gone the grey of
something left out in the weather, the shadow under the hat still black.

The scarf, hat band and cuffs are left exactly as drawn (the teal), and the
accent masks are copied as they are, so the player's colour still tints them:
a figure of ash with one living colour on it. The rig and the clips are the
Stranger's own (web/puppet/cast.ts reuses his rig.json and anim.json with
this folder as the base), so nothing else is generated.

  python3 art-tools/avatar_parts/revenant.py            (every image)
  python3 art-tools/avatar_parts/revenant.py --preview OUT.png
"""
import os, shutil, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'web', 'art', 'stranger')
OUT = os.path.join(ROOT, 'web', 'art', 'revenant')

# the ash ramp, dark to light: slate in the folds, pale ash on the lit side,
# a bone-white edge where the drawing's highlight was
RAMP = np.array([
    [0.00, 22, 24, 30],
    [0.12, 52, 58, 68],
    [0.40, 122, 133, 150],
    [0.70, 184, 195, 208],
    [1.00, 238, 236, 226],
], dtype=float)
INK = 34          # at or under this lightness a pixel is line or shadow: kept dark
LIFT = 0.5        # gamma on the lightness above the ink: under 1 pales the mid-tones


def ramp(t):
    out = np.empty(t.shape + (3,))
    for k in range(3):
        out[..., k] = np.interp(t, RAMP[:, 0], RAMP[:, k + 1])
    return out


def recolour(im, mask=None):
    a = np.asarray(im.convert('RGBA')).astype(float)
    rgb = a[..., :3]
    light = rgb @ np.array([0.299, 0.587, 0.114])
    t = np.clip((light - INK) / (255 - INK), 0, 1) ** LIFT
    ink = light <= INK
    ash = ramp(t)
    # line and shadow: the drawing's own darkness, cooled a touch
    dark = np.stack([light * 0.85, light * 0.9, light * 1.05], -1)
    new = np.where(ink[..., None], dark, ash)
    if mask is not None:
        # the teal stays as drawn, so the player's colour tints it as on the Stranger
        m = np.asarray(mask.convert('RGBA').resize(im.size))[..., 3].astype(float)[..., None] / 255   # white, its alpha the mask
        new = new * (1 - m) + rgb * m
    a[..., :3] = np.clip(new, 0, 255)
    return Image.fromarray(a.astype(np.uint8))


def mask_for(folder, name):
    p = os.path.join(folder, 'accent', os.path.splitext(name)[0] + '.png')
    return Image.open(p) if os.path.exists(p) else None


def build():
    for sub in ['', 'half']:
        src, out = os.path.join(SRC, sub), os.path.join(OUT, sub)
        os.makedirs(out, exist_ok=True)
        if os.path.isdir(os.path.join(src, 'accent')):
            shutil.copytree(os.path.join(src, 'accent'), os.path.join(out, 'accent'), dirs_exist_ok=True)
        n = 0
        for name in sorted(os.listdir(src)):
            if not name.endswith(('.png', '.webp')) or name == 'table_preview.png':
                continue
            im = recolour(Image.open(os.path.join(src, name)), mask_for(src, name))
            if name.endswith('.webp'):
                im.save(os.path.join(out, name), quality=88)
            else:
                im.save(os.path.join(out, name), optimize=True)
            n += 1
        print(f'{os.path.relpath(out, ROOT)}: {n} images')


if __name__ == '__main__':
    if '--preview' in sys.argv:
        dest = sys.argv[sys.argv.index('--preview') + 1]
        names = ['frame_bet.png', 'frame_win_big.png', 'body.png']
        ims = [Image.open(os.path.join(SRC, n)).convert('RGBA') for n in names]
        row = Image.new('RGBA', (sum(i.width for i in ims) * 1, ims[0].height * 2), (40, 60, 48, 255))
        x = 0
        for n, im in zip(names, ims):
            row.alpha_composite(im, (x, 0))
            row.alpha_composite(recolour(im, mask_for(SRC, n)), (x, im.height))
            x += im.width
        row.convert('RGB').save(dest)
        print(dest)
    else:
        build()
