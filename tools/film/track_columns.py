"""Where the seven columns stand in the projects shot, frame by frame, for the homepage's callouts.

In the projects chapter the seven columns on the sea floor are the seven projects: each gets a numbered balloon with a
leader line to the top of its column. This finds the top of every column in each 48 fps frame of the shot.

The columns are grey and the water is blue, so a green-to-blue ratio separates them (the sand passes too, so the
search stops just above the sand line, found on each frame). Scanning down from the water, the first column pixel in
each image column traces a staircase, and every step of the staircase is one column's top: the six finished columns
step up from the farthest to the nearest finished one, and the half-built column in front of them, which the arm is
printing, shows as a low step between the tall column and the print head. The seven steps from the left are the
columns (the print head and arm come after them). Tracking starts on the held frame (K7) and walks out in both
directions, matching each column to the step nearest where it was in the previous frame. Positions are smoothed
over a few frames to take out the generated footage's shimmer.

Output: src/content/columns.json, {from, to, tops: [[x1, y1, ..., x7, y7] per frame]} in 1920 x 1080 frame pixels,
nearest column first. The anchor is the middle of the visible part of each column's top (at most 45 px in from its
left end). Run with the homepage-film venv: ~/Projects/homepage-film/.venv/bin/python tools/film/track_columns.py
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import seq48  # noqa: E402
from cut import keys  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/content/columns.json'
HELD = 2 * keys()['K7']  # the held frame of the projects shot (48 fps)
FIRST, LAST = HELD - 36, HELD + 60  # the shot's span around it
X0, X1, Y0 = 0, 1920, 200  # the search: below the bright water under the surface, down to the sand line


def staircase(index: int) -> list[tuple[int, int, int]]:
    """Steps of the columns' top outline: (left x, right x, top y), left to right."""
    a = np.asarray(seq48.frame(index)[0], dtype=np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mask = ((g / (b + 1) > 0.8) & (g + r > 70)).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # The sand line: from the bottom up, the last row where the open sea on the left is mostly sand.
    rows = mask[:, :500].mean(axis=1)
    sand = len(rows)
    while sand > Y0 and rows[sand - 1] >= 0.5:
        sand -= 1
    Y1 = sand - 6
    sub = mask[Y0:Y1, X0:X1]
    # The first pixel of a run of six, so a speck of caustic light does not count as a top.
    solid = cv2.erode(sub, np.ones((6, 1), np.uint8), anchor=(0, 0))
    found = solid.any(axis=0)
    top = np.where(found, np.argmax(solid > 0, axis=0) + Y0, Y1)
    top = cv2.medianBlur(top.astype(np.float32).reshape(1, -1), 5).ravel()
    steps = []
    start = 0
    for x in range(1, len(top) + 1):
        if x == len(top) or abs(top[x] - top[x - 1]) > 5:
            if x - start >= 5:
                y = float(np.median(top[start:x]))
                # Not the sand at the line (bottom), nor anything running off the top of the search band.
                if Y0 + 5 < y < sand - 18:
                    steps.append((start + X0, x - 1 + X0, y))
            start = x
    # The print head's nozzle touches the nearest column and splits its top in two: join steps at the same height
    # with only a small gap between them.
    merged: list[tuple[int, int, float]] = []
    for step in steps:
        if merged and abs(step[2] - merged[-1][2]) <= 9 and step[0] - merged[-1][1] <= 25:
            left, right, y = merged[-1]
            wide = (right - left) >= (step[1] - step[0])
            merged[-1] = (left, step[1], y if wide else step[2])
        else:
            merged.append(step)
    return merged


def anchor(step: tuple[int, int, int]) -> tuple[float, float]:
    left, right, y = step
    return left + min(right - left, 90) / 2, y


def main() -> None:
    held = staircase(HELD)
    # The first seven steps from the left, far to near; the print head and arm come after them.
    cols = sorted(held, key=lambda s: s[0])[:7]
    if len(cols) != 7:
        sys.exit(f'expected 7 columns on the held frame, found {len(cols)}: {cols}')
    cols = cols[::-1]  # nearest first
    track: dict[int, list[tuple[float, float]]] = {HELD: [anchor(s) for s in cols]}
    for direction in (1, -1):
        last = cols
        i = HELD + direction
        while FIRST <= i <= LAST:
            steps = staircase(i)
            now: list[tuple[float, float, float]] = []
            for k, (l0, r0, y0) in enumerate(last):
                # Each column stands to the left of the one in front of it.
                options = [s for s in steps if k == 0 or s[0] < now[k - 1][0] - 3]
                best = min(options, key=lambda s: abs(s[0] - l0) + abs(s[2] - y0) * 1.5, default=None)
                if best is not None and abs(best[0] - l0) + abs(best[2] - y0) <= 30:
                    now.append(best)
                elif k > 0:
                    # Lost in this frame (two far columns read as one step): move with the column in front.
                    dx = now[k - 1][0] - last[k - 1][0]
                    dy = now[k - 1][2] - last[k - 1][2]
                    now.append((l0 + dx, r0 + dx, y0 + dy))
                else:
                    now.append((l0, r0, y0))
            track[i] = [anchor(s) for s in now]
            last = now
            i += direction
    frames = sorted(track)
    data = np.array([[c for xy in track[f] for c in xy] for f in frames], dtype=np.float64)
    # Smooth over five frames (median, then a short mean) to take out the shimmer.
    smooth = data.copy()
    for f in range(len(frames)):
        lo, hi = max(0, f - 2), min(len(frames), f + 3)
        smooth[f] = np.median(data[lo:hi], axis=0)
    out = smooth.copy()
    for f in range(len(frames)):
        lo, hi = max(0, f - 1), min(len(frames), f + 2)
        out[f] = smooth[lo:hi].mean(axis=0)
    OUT.write_text(
        json.dumps(
            {
                'note': 'Generated by tools/film/track_columns.py. Tops of the seven columns in the projects shot, '
                '[x, y] x 7 per 48 fps frame from `from` to `to`, 1920 x 1080 px, nearest column first.',
                'from': frames[0],
                'to': frames[-1],
                'tops': [[int(round(v)) for v in row] for row in out],
            },
            separators=(',', ':'),
        )
        + '\n'
    )
    print(f'{OUT.relative_to(ROOT)}: frames {frames[0]}-{frames[-1]}', file=sys.stderr)


if __name__ == '__main__':
    main()
