"""Phone crop for the homepage film: a 544 x 1080 window (1:2) of each 1920 x 1080 frame that pans to follow the
subject. TRACK places the window centre (a fraction of frame width) at points named by clip and share of the clip
(cut.at), so a new cut moves the pan with its clips; KEYS are those points in master frames, joined by a monotone
cubic so the pan never overshoots. Check changes with `python tools/film/track.py --sheet out.jpg` before
re-exporting. The last point must stay where the closing loop's phone crop was cut (0.520)."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut import at, masters  # noqa: E402

W, H = 1920, 1080
CW = 544  # crop width in source pixels (1:2, a little wider than a 9:19.5 phone so older 9:16 phones still fill)
TRACK = [
    ('A', 0, 0.540), ('A', 0.29, 0.520), ('A', 0.52, 0.500), ('A', 0.72, 0.530),
    ('T1', 0, 0.560), ('T1', 0.6421, 0.580),
    ('T2', 0, 0.615), ('T2', 0.2947, 0.590), ('T2', 0.6105, 0.565),
    ('B1', 0, 0.555), ('B1', 0.4113, 0.580), ('B1', 0.7339, 0.625),
    ('B2', 0, 0.655), ('B2', 0.3458, 0.610), ('B2', 0.6729, 0.560),
    ('C', 0, 0.550), ('C', 0.5, 0.530),
    ('D', 0, 0.550), ('D', 0.5, 0.585),
    ('E', 0, 0.615), ('E', 0.43, 0.590), ('E', 0.78, 0.540), ('E', 1, 0.520),
]
KEYS = [(at(c, s), x) for c, s, x in TRACK]


def pchip(xs, ys, x):
    xs = np.asarray(xs, float); ys = np.asarray(ys, float)
    h = np.diff(xs); d = np.diff(ys) / h
    m = np.zeros_like(ys)
    for k in range(1, len(xs) - 1):
        if d[k - 1] * d[k] > 0:
            w1, w2 = 2 * h[k] + h[k - 1], h[k] + 2 * h[k - 1]
            m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k])
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    t = (x - xs[i]) / h[i]
    h00 = (1 + 2 * t) * (1 - t) ** 2; h10 = t * (1 - t) ** 2; h01 = t * t * (3 - 2 * t); h11 = t * t * (t - 1)
    return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]


def centre(frame48: int) -> float:
    """Window centre (fraction of width) for a 48 fps frame index."""
    return float(pchip([k[0] for k in KEYS], [k[1] for k in KEYS], frame48 / 2))


def crop_x(frame48: int) -> int:
    return int(round(min(W - CW, max(0, centre(frame48) * W - CW / 2))))


if __name__ == '__main__':
    import argparse
    from PIL import Image, ImageDraw
    ap = argparse.ArgumentParser(); ap.add_argument('--sheet'); ap.add_argument('--frames', default='')
    import seq48
    ap.add_argument('--src', default=seq48.SRC)
    a = ap.parse_args()
    n = masters()
    fr = [int(x) for x in a.frames.split(',')] if a.frames else list(range(0, n, 26)) + [n - 1]
    tw, th = 384, 216; cols = 6; rows = (len(fr) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * th)); d = ImageDraw.Draw(sheet)
    for k, f in enumerate(fr):
        im = Image.open(f'{a.src}/{f:04d}.png').convert('RGB').resize((tw, th))
        X, Y = (k % cols) * tw, (k // cols) * th
        sheet.paste(im, (X, Y))
        x0 = crop_x(f * 2) * tw / W; x1 = x0 + CW * tw / W
        d.rectangle([X + x0, Y, X + x1, Y + th - 1], outline=(255, 230, 0), width=2)
        d.rectangle([X, Y, X + 44, Y + 16], fill=(0, 0, 0)); d.text((X + 3, Y + 2), str(f), fill=(255, 230, 0))
    sheet.save(a.sheet, quality=88)
