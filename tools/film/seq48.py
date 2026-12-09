"""The film's 48 fps sequence, shared by every export (H.264 chunks, AVIF fallback, stills).

Even frames j are the 24 fps masters (master j/2), exactly. Odd frames are RIFE 2x in-betweens, used as RIFE makes
them: no sharpening (ROF, 9 Dec: "just leave it"). FILM_SHARPEN=1 brings back the old pass, which sharpened each
in-between just enough to match its two neighbours.

The frame count comes from the masters folder, so a new cut needs no edits here: n24() masters give
n48() = 2 * n24() - 1 frames. Paths can be moved with FILM_MASTERS, FILM_RIFE and FILM_JSON.
"""
import os
import re

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SRC = os.environ.get('FILM_MASTERS', '/Users/sneezebot/Projects/homepage-film/v12/out_v12j/frames')
MID = os.environ.get('FILM_RIFE', '/Volumes/Storage/work-site-v2/rife48-v12j')  # RIFE output: file j + 1 is frame j
FILM_JSON = os.environ.get('FILM_JSON', '/Users/sneezebot/Projects/homepage-film/v12/out_v12j/film_v12.json')
SHARPEN = os.environ.get('FILM_SHARPEN') == '1'
W, H = 1920, 1080
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def film_base() -> str:
    """The cut's URL folder, /film/<cut>, from FILM_BASE in src/film/assets.ts (the one place the cut is named)."""
    src = open(os.path.join(REPO, 'src', 'film', 'assets.ts')).read()
    m = re.search(r"FILM_BASE\s*=\s*'(/film/[\w.-]+)'", src)
    if not m:
        raise SystemExit('FILM_BASE not found in src/film/assets.ts')
    return m.group(1)


def web_dir() -> str:
    """public/film/<cut>: where the cut's files go."""
    return os.path.join(REPO, 'public', film_base().lstrip('/'))


def n24() -> int:
    files = sorted(f for f in os.listdir(SRC) if f.endswith('.png') and f[:4].isdigit())
    n = len(files)
    if not n or files[-1] != f'{n - 1:04d}.png':
        raise SystemExit(f'masters in {SRC} must be numbered 0000.png .. {n - 1:04d}.png with no gaps')
    return n


def n48() -> int:
    return 2 * n24() - 1


def check_rife():
    """The in-betweens must come from these masters: same count, and file 2k + 1 identical to master k."""
    n = n48()
    have = len([f for f in os.listdir(MID) if f.endswith('.png')])
    if have < n:
        raise SystemExit(f'{MID} has {have} frames, the masters need {n}: run tools/film/rife.sh first')
    for k in (0, n24() // 2, n24() - 1):
        a = np.asarray(master(k), np.int16)
        b = np.asarray(Image.open(f'{MID}/{2 * k + 1:08d}.png').convert('RGB'), np.int16)
        if a.shape != b.shape or np.abs(a - b).mean() > 1.0:
            raise SystemExit(f'{MID} was made from other masters (frame {k} differs): run tools/film/rife.sh again')


def master(k: int) -> Image.Image:
    im = Image.open(f'{SRC}/{k:04d}.png').convert('RGB')
    if im.size != (W, H):
        raise SystemExit(f'master {k} is {im.size}, expected {W} x {H}')
    return im


def lap_parts(a):
    """Half-resolution luma and its Laplacian, for a float RGB array."""
    g = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    h = g.reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3))
    return h[1:-1, 1:-1] * 4 - h[:-2, 1:-1] - h[2:, 1:-1] - h[1:-1, :-2] - h[1:-1, 2:]


def sharpness(img) -> float:
    return float(lap_parts(np.asarray(img, np.float32)).std())


def master_sharpness(k: int) -> float:
    return sharpness(master(k))


def equalise(img, target):
    """Sharpen img (unsharp mask, sigma 1) by the amount that brings its fine detail up to `target`.
    By linearity, lap(img + a*D) = L1 + a*L2, so the amount solves a quadratic exactly."""
    a = np.asarray(img, np.float32)
    D = a - gaussian_filter(a, sigma=(1.0, 1.0, 0))
    L1, L2 = lap_parts(a), lap_parts(D)
    v1, v2, c = L1.var(), L2.var(), float(((L1 - L1.mean()) * (L2 - L2.mean())).mean())
    t2 = target * target
    if v1 >= t2 or v2 <= 1e-6:
        return img, 0.0
    disc = c * c - v2 * (v1 - t2)
    amt = float(np.clip((-c + np.sqrt(max(disc, 0.0))) / v2, 0.0, 1.2))
    return Image.fromarray(np.clip(a + amt * D + 0.5, 0, 255).astype(np.uint8)), amt


def targets_for(js, sharp):
    """Detail target of each odd frame in js: 0.98 of the mean of its two masters' (sharp: master -> sharpness)."""
    return {j: 0.98 * (sharp[j // 2] + sharp[j // 2 + 1]) / 2 for j in js if j % 2}


def masters_needed(js):
    return sorted({k for j in js if j % 2 for k in (j // 2, j // 2 + 1)})


def frame(j: int, target: float | None = None):
    """Frame j of the 48 fps sequence and the sharpening applied (0 for masters, and always 0 unless SHARPEN)."""
    if j % 2 == 0:
        return master(j // 2), 0.0
    img = Image.open(f'{MID}/{j + 1:08d}.png').convert('RGB')
    if not SHARPEN or target is None:
        return img, 0.0
    return equalise(img, target)
