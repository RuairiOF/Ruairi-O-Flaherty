"""How much of the masters' fine detail an encode keeps, in brightness (luma) and in colour (chroma), clip by clip.

Detail is the spread (standard deviation) of the Laplacian: luma at full size, chroma (Cb and Cr, BT.709) at half
size in each direction, the grid a 4:2:0 encode stores colour on, so the figure says what the encoder threw away
rather than what 4:2:0 cannot hold. Each figure is the encode's detail over the reference's: 100% is everything kept.
The reference is the 48 fps sequence (tools/film/seq48.py), so in-betweens are measured against RIFE's own frames.

    tools/film/retention.py w1920.mp4          # an H.264 encode of the whole sequence (frame j = sequence frame j)
    tools/film/retention.py p544.mp4           # the phone crop: the reference is cropped the same way (track.py)
    tools/film/retention.py --avif public/film/v12j/w1920
    --every 6 (frames sampled), --range 276-654 (48 fps frames; also reported apart from the rest)
"""
import argparse
import os
import subprocess
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seq48  # noqa: E402
from cut import clips  # noqa: E402
from track import CW, crop_x  # noqa: E402

W, H = seq48.W, seq48.H
M = np.array([[0.2126, 0.7152, 0.0722], [-0.1146, -0.3854, 0.5], [0.5, -0.4542, -0.0458]], np.float32)


def lap(p):
    return p[1:-1, 1:-1] * 4 - p[:-2, 1:-1] - p[2:, 1:-1] - p[1:-1, :-2] - p[1:-1, 2:]


def detail(rgb):
    """(luma detail, chroma detail) of an RGB uint8 frame."""
    ycc = np.asarray(rgb, np.float32) @ M.T
    h, w = ycc.shape[:2]
    y = lap(ycc[..., 0]).std()
    half = ycc[..., 1:].reshape(h // 2, 2, w // 2, 2, 2).mean(axis=(1, 3))
    c = (lap(half[..., 0]).std() + lap(half[..., 1]).std()) / 2
    return float(y), float(c)


def width(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width',
                          '-of', 'csv=p=0', path], capture_output=True, text=True, check=True).stdout
    return int(out.strip())


def mp4_frames(path, js, w=W):
    """Decode the frames js (sorted) of an encode, w pixels wide, to RGB."""
    every = js[1] - js[0]
    sel = f'not(mod(n\\,{every}))'
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-vf',
           f"select='{sel}',scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int,format=rgb24",
           '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    for j in js:
        buf = p.stdout.read(w * H * 3)
        if len(buf) < w * H * 3:
            raise SystemExit(f'{path}: ran out of frames at {j}')
        yield j, np.frombuffer(buf, np.uint8).reshape(H, w, 3)
    p.wait()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('mp4', nargs='?')
    ap.add_argument('--avif', help='a folder of NNNN.avif frames instead')
    ap.add_argument('--every', type=int, default=6)
    ap.add_argument('--range', default='276-654')
    a = ap.parse_args()
    n = seq48.n48()
    js = list(range(0, n, a.every))
    lo, hi = (int(v) for v in a.range.split('-'))
    w = width(a.mp4) if a.mp4 else Image.open(f'{a.avif}/0000.avif').size[0]
    if w not in (W, CW):
        raise SystemExit(f'{a.mp4 or a.avif} is {w} wide: only the full frame ({W}) and the phone crop ({CW}) are measured')
    src = mp4_frames(a.mp4, js, w) if a.mp4 else ((j, Image.open(f'{a.avif}/{j:04d}.avif').convert('RGB')) for j in js)
    rows = []
    for j, img in src:
        ref = seq48.frame(j)[0]
        if w == CW:
            x = crop_x(j)
            ref = ref.crop((x, 0, x + CW, H))
        (ey, ec), (ry, rc) = detail(img), detail(ref)
        rows.append((j, ey / ry, ec / rc))
    r = np.array(rows)

    def line(name, m):
        if m.any():
            print(f'{name:14} {int(m.sum()):4d} frames   luma {100 * r[m, 1].mean():5.1f}%   '
                  f'colour {100 * r[m, 2].mean():5.1f}%   (worst {100 * r[m, 1].min():.1f}% / {100 * r[m, 2].min():.1f}%)')

    for name, (a0, b0) in clips().items():
        line(name, (r[:, 0] >= 2 * a0) & (r[:, 0] < 2 * b0))
    inside = (r[:, 0] >= lo) & (r[:, 0] <= hi)
    line(f'{lo}-{hi}', inside)
    line('rest', ~inside)
    line('all', np.ones(len(r), bool))


if __name__ == '__main__':
    main()
