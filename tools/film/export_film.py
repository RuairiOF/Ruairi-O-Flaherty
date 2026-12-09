"""Export the homepage film for the web.

Reads the 24 fps master frames and the RIFE in-betweens, and writes, for every 48 fps frame j (0 .. n48 - 1), into
the cut's folder public/film/<cut> (FILM_BASE in src/film/assets.ts):
  w1920/jjjj.avif   full frame, 1920 x 1080 (large and retina screens)
  w1280/jjjj.avif   full frame, 1280 x 720 (smaller screens)
  p544/jjjj.avif    phone crop, 544 x 1080, panned with tools/film/track.py
These are the fallback for browsers without WebCodecs H.264 (tools/film/encode_film.py makes the main delivery).
Plus data.json: the phone crop position and the brightness of the screen regions that the page UI
sits on (navbar, corners, text column), per 24 fps frame, so the UI can pick light or dark ink.

Even j are the master frames, exactly. Odd j are RIFE 2x in-betweens, as RIFE makes them (tools/film/seq48.py).

  ~/Projects/homepage-film/.venv/bin/python tools/film/export_film.py [--only 0:200] [--profiles w1920,w1280,p544]
"""
import argparse, io, json, os, sys, time
from multiprocessing import Pool

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seq48  # noqa: E402
from track import CW, crop_x  # noqa: E402

SRC, MID = seq48.SRC, seq48.MID  # 24 fps masters; RIFE output (2k+1 = master k, 2k+2 = the in-between)
OUT = seq48.web_dir()
N24, N48 = seq48.n24(), seq48.n48()
QUALITY = {'w1920': 52, 'w1280': 52, 'p544': 56}


REGIONS_WIDE = {  # x0, x1, y0, y1 as fractions of the 16:9 frame
    'navL': (0.00, 0.40, 0.00, 0.08), 'navR': (0.55, 1.00, 0.00, 0.08),
    'textL': (0.04, 0.46, 0.22, 0.86), 'cornerL': (0.00, 0.30, 0.86, 1.00), 'cornerR': (0.70, 1.00, 0.86, 1.00),
}
REGIONS_TALL = {  # fractions of the phone crop
    'nav': (0.00, 1.00, 0.00, 0.08), 'top': (0.00, 1.00, 0.08, 0.42), 'low': (0.00, 1.00, 0.52, 0.88),
    'corner': (0.00, 1.00, 0.88, 1.00),
}


def luma_means(arr, regions):
    h, w = arr.shape[:2]
    g = arr @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    return {k: int(round(float(g[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)].mean())))
            for k, (x0, x1, y0, y1) in regions.items()}


def save(img, path, q):
    tmp = path + '.tmp'
    img.save(tmp, 'AVIF', quality=q, speed=6, subsampling='4:2:0')
    os.replace(tmp, path)


def work(task):
    j, profiles, targets = task
    img, amt = seq48.frame(j, targets.get(j))
    x = crop_x(j)
    if 'w1920' in profiles:
        save(img, f'{OUT}/w1920/{j:04d}.avif', QUALITY['w1920'])
    if 'w1280' in profiles:
        save(img.resize((1280, 720), Image.LANCZOS), f'{OUT}/w1280/{j:04d}.avif', QUALITY['w1280'])
    crop = img.crop((x, 0, x + CW, 1080))
    if 'p544' in profiles:
        save(crop, f'{OUT}/p544/{j:04d}.avif', QUALITY['p544'])
    stats = None
    if j % 2 == 0:
        stats = {'wide': luma_means(np.asarray(img, np.float32), REGIONS_WIDE),
                 'tall': luma_means(np.asarray(crop, np.float32), REGIONS_TALL)}
    return j, x, amt, stats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--profiles', default='w1920,w1280,p544', help="'' writes data.json alone")
    ap.add_argument('--procs', type=int, default=8)
    a = ap.parse_args()
    profiles = {p for p in a.profiles.split(',') if p}
    for p in profiles:
        os.makedirs(f'{OUT}/{p}', exist_ok=True)
    lo, hi = (0, N48)
    if a.only:
        lo, hi = (int(v) for v in a.only.split(':'))
    t0 = time.time()
    # Fine-detail level of each master, so each in-between can be matched to its two neighbours.
    targets = {}
    if seq48.SHARPEN:
        ks = seq48.masters_needed(range(lo, hi))
        with Pool(a.procs) as pool:
            sharp = dict(zip(ks, pool.map(seq48.master_sharpness, ks, chunksize=8)))
        targets = seq48.targets_for(range(lo, hi), sharp)
        print(f'sharpness of {len(ks)} masters in {time.time() - t0:.0f}s', flush=True)
    rows = {}
    with Pool(a.procs) as pool:
        for n, (j, x, amt, stats) in enumerate(pool.imap_unordered(work, [(j, profiles, targets) for j in range(lo, hi)], chunksize=4)):
            rows[j] = (x, amt, stats)
            if n % 100 == 0:
                print(f'{n}/{hi - lo} frames, {time.time() - t0:.0f}s', flush=True)
    if (lo, hi) == (0, N48):
        data = {
            'frames': N48, 'fps': 48, 'master_fps': 24, 'crop_w': CW, 'size': [1920, 1080],
            'crop_x': [rows[j][0] for j in range(N48)],
            'luma': {'wide': {k: [rows[j][2]['wide'][k] for j in range(0, N48, 2)] for k in REGIONS_WIDE},
                     'tall': {k: [rows[j][2]['tall'][k] for j in range(0, N48, 2)] for k in REGIONS_TALL}},
            'regions': {'wide': REGIONS_WIDE, 'tall': REGIONS_TALL},
            'sharpened': {str(j): round(rows[j][1], 3) for j in range(1, N48, 2)},
        }
        with open(f'{OUT}/data.json', 'w') as f:
            json.dump(data, f, separators=(',', ':'))
    amts = [rows[j][1] for j in rows if j % 2]
    if amts:
        print(f'in-betweens sharpened: mean {np.mean(amts):.2f}, max {np.max(amts):.2f}')
    for p in sorted(profiles):
        files = [f for f in os.listdir(f'{OUT}/{p}') if f.endswith('.avif')]
        tot = sum(os.path.getsize(f'{OUT}/{p}/{f}') for f in files)
        print(f'{p}: {len(files)} files, {tot / 1e6:.1f} MB, {tot / max(1, len(files)) / 1024:.1f} KB avg')
    print(f'done in {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
