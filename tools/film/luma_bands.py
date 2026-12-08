"""Brightness under the page's fixed UI, for every master frame of the homepage film.

The navbar sits over the top of the frame and the readouts over the bottom, so for each 24 fps master this measures
the mean luma (Rec. 709 weights on the encoded values, 0-255) in a grid over the top and bottom bands of the
1920 x 1080 frame: 32 columns of 60 px, 3 rows of 72 px at the top (y 0-216) and 3 at the bottom (y 864-1080).
The player maps each UI element's screen rectangle onto the frame it is drawing (crop and scale included) and picks
white or ink text from the cells underneath, with hysteresis.

Output: public/film/v12/luma.bin, uint8, master-major: [m][row 0..5][col 0..31] (rows 0-2 top, 3-5 bottom).
Run with the homepage-film venv: ~/Projects/homepage-film/.venv/bin/python tools/film/luma_bands.py
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
FRAMES = ROOT / 'public/film/v12/w1920'
OUT = ROOT / 'public/film/v12/luma.bin'
COLS, ROWS, CELL_W, CELL_H, BAND = 32, 3, 60, 72, 216


def bands(path: Path) -> np.ndarray:
    rgb = np.asarray(Image.open(path).convert('RGB'), dtype=np.float32)
    luma = rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722
    top = luma[:BAND].reshape(ROWS, CELL_H, COLS, CELL_W).mean(axis=(1, 3))
    bottom = luma[-BAND:].reshape(ROWS, CELL_H, COLS, CELL_W).mean(axis=(1, 3))
    return np.clip(np.rint(np.concatenate([top, bottom])), 0, 255).astype(np.uint8)


def main() -> None:
    masters = sorted(p for p in FRAMES.glob('*.avif') if int(p.stem) % 2 == 0)
    out = np.zeros((len(masters), ROWS * 2, COLS), dtype=np.uint8)
    for i, p in enumerate(masters):
        assert int(p.stem) == i * 2, p
        out[i] = bands(p)
        if i % 100 == 0:
            print(i, file=sys.stderr)
    OUT.write_bytes(out.tobytes())
    print(f'{OUT} {out.shape} {OUT.stat().st_size} bytes')


if __name__ == '__main__':
    main()
