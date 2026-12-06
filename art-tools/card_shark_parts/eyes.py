# The Card Shark's blink, made from its own master head so it sits exactly on
# it (the character sheet's eye pieces are front-on; the head is three-quarter).
# The Grey's way (grey_alien_parts/eyes.py). One eye shows: a black ball with a
# highlight under the eyeshade's shadow, a lash stroke running into its top
# left from the eye's left corner and one out of its right side down to the
# right corner.
#   41 the lid half down (the blink's half), 42 the lid shut
# The ball is painted out with the skin round it, filled in from either side of
# the lid's line (the shaded skin above it, the cheek below; never the black
# lines, the eyeshade or the teeth), and the lid's edge drawn as a dark line:
# shut, it runs corner to corner and joins the two drawn strokes. Writes
# master-sized pieces card_shark_face_41..42 and their fits (exactly on the
# master) for face.json. Run after own_master.py, before pose_rig.py:
#   python3 art-tools/card_shark_parts/eyes.py
import os, json
import numpy as np
from PIL import Image
from scipy import ndimage
K = os.path.dirname(os.path.abspath(__file__)) + '/'
F = K + 'card_shark_face/'
m = np.array(Image.open(F + 'card_shark_master.png').convert('RGBA')).astype(float)
H, W = m.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
lum = m[..., :3].max(-1)
solid = m[..., 3] > 200

# the ball: dark inside an ellipse round it (which leaves out the eyeshade's
# shadow over its top and the two strokes), the highlight filled in, and its
# antialiased rim
CX, CY, RX, RY = 259.0, 76.5, 12.0, 13.0
inside = ((xx - CX) / RX) ** 2 + ((yy - CY) / RY) ** 2 <= 1
ball = ndimage.binary_fill_holes(inside & (lum < 60) & solid)
lab, _ = ndimage.label(ball)
ball = lab == lab[int(CY), int(CX)]
# its antialiased rim, out to where the skin is, but not into the black lines
# it touches (the strokes, the eyeshade's shadow), which stay as drawn
lines = (lum < 40) & ~ball
ball |= ndimage.binary_dilation(ball, iterations=2) & (lum < 105) & ~ndimage.binary_dilation(lines, iterations=1)
ys, xs = np.nonzero(ball)
print(f'ball: x {xs.min()}-{xs.max()}, y {ys.min()}-{ys.max()}, {ball.sum()} px')

# the eye's corners: where the left stroke ends, and the right stroke's middle
LEFT, RIGHT = (243.0, 68.5), (276.0, 79.0)


def line_y(x0, y0, x1, y1, bow):
    """A lid's edge from (x0, y0) to (x1, y1), bowed down by `bow` at its middle."""
    t = np.clip((xx - x0) / (x1 - x0), 0, 1)
    return y0 + (y1 - y0) * t + bow * 4 * t * (1 - t)


def fill(region, sources):
    """The region painted from the source pixels round it, smoothly (a harmonic fill)."""
    f = m[..., :3].copy()
    s = sources.astype(float)
    num = np.stack([ndimage.gaussian_filter(f[..., c] * s, 5) for c in range(3)], -1)
    f[region] = (num / np.maximum(ndimage.gaussian_filter(s, 5), 1e-6)[..., None])[region]
    known = (sources | region).astype(float)
    for _ in range(300):
        num = np.stack([ndimage.uniform_filter(f[..., c] * known, 3) for c in range(3)], -1)
        f[region] = (num / np.maximum(ndimage.uniform_filter(known, 3), 1e-6)[..., None])[region]
    return f


def lid(edge, x0, x1, shut):
    """The ball covered above `edge` (all of it when shut), and the edge drawn from x0 to x1."""
    o = m.copy()
    near = ndimage.binary_dilation(ball, iterations=8) & ~ball & solid & (lum >= 45)
    above, below = yy < edge, yy >= edge
    cover = ball & (above | shut)
    o[..., :3] = np.where((cover & above)[..., None], fill(cover & above, near & above), o[..., :3])
    if shut:
        o[..., :3] = np.where((cover & below)[..., None], fill(cover & below, near & below), o[..., :3])
    k = np.clip(1.6 - np.abs(yy - edge), 0, 1) * (xx >= x0) * (xx <= x1)
    o[..., :3] = o[..., :3] * (1 - k[..., None]) + np.array([16, 14, 18.0]) * k[..., None]
    return o


xs_ball = np.nonzero(ball.any(0))[0]
half = line_y(xs_ball.min(), 72.5, xs_ball.max(), 79.5, 1.0)       # half down the ball, the corners' slope
shut = line_y(*LEFT, *RIGHT, 3.0)
pieces = {41: lid(half, xs_ball.min(), xs_ball.max(), False), 42: lid(shut, LEFT[0], RIGHT[0], True)}
fits = {}
for i, a in pieces.items():
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(F + f'card_shark_face_{i}.png')
    fits[f'card_shark_face_{i}.png'] = [0, 0, 1.0]
os.makedirs(K + 'card_shark_rig/face', exist_ok=True)
p = K + 'card_shark_rig/face/fits.json'
old = json.load(open(p)) if os.path.exists(p) else {}
old.update(fits)
json.dump(old, open(p, 'w'), indent=1)
print(len(pieces), 'eye pieces')
