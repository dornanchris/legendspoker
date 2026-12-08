"""A small portrait of every puppet, for the screens that are not the table
(the curtain call at the end of a table, results.ts), and the player's own
face beside their name on the table:

    python3 art-tools/build/portraits.py [id ...]

web/art/<id>/portrait.webp: the master head (its eyes and mouth at rest),
trimmed to what is drawn, set in a 192px square, top-aligned so the face sits
in the upper middle. A puppet with an accent mask of its master head (the
Stranger: art-tools/avatar_parts/accent_masks.py) also gets accent/portrait.png,
the mask cut the same way, so the head can wear the player's colour
(avatarFace in web/screens/shared.ts). Run again after a puppet is rebuilt;
name ids to redo only those.
"""
import glob, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
S = 192
only = set(sys.argv[1:])


def place(im, box, k):
    """`im` cut to `box`, scaled by k, in the portrait's square."""
    im = im.crop(box)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.alpha_composite(im, ((S - im.width) // 2, max(0, round(S * 0.06))))
    return out


for art in sorted(glob.glob(os.path.join(ROOT, 'web', 'art', '*', 'master.png'))):
    d = os.path.dirname(art)
    if only and os.path.basename(d) not in only:
        continue
    im = Image.open(art).convert('RGBA')
    box = im.getbbox()
    w, h = box[2] - box[0], box[3] - box[1]
    k = min(S * 0.94 / w, S * 1.02 / h)
    place(im, box, k).save(os.path.join(d, 'portrait.webp'), quality=88)
    mask = os.path.join(d, 'accent', 'master.png')
    if os.path.exists(mask):
        place(Image.open(mask).convert('RGBA'), box, k).save(os.path.join(d, 'accent', 'portrait.png'), optimize=True)
    print(os.path.basename(d))
