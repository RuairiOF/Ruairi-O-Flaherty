"""Closing loop and keyframe stills for the site.

Loop: the 97-frame K8 loop (its first frame is the film's last), encoded as AV1 and H.264 MP4, full frame
(1920 x 1080) and the phone crop (544 x 1080 at the film's last crop offset), tagged BT.709 so browsers
decode it to the same colours as the AVIF frames. Posters are the loop's first frame.
Stills: keyframes at 1920 and 960 wide, AVIF and JPEG.

    ~/Projects/homepage-film/.venv/bin/python tools/film/encode_loop.py
"""
import json
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = Path.home() / 'Projects/homepage-film/v12/out'
OUT = ROOT / 'public/film/v12'
LOOP = OUT / 'loop'
STILLS = OUT / 'stills'
KEYS = {'K1': 0, 'K2': 139, 'K3': 234, 'K4': 329, 'K4B': 453, 'K5': 560, 'K6': 679, 'K7': 801, 'K8': 915}

TAGS = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']
SCALE = 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int'


def ff(args):
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y'] + args
    subprocess.run(cmd, check=True)


def encode(crop, name):
    vf = (f'crop={crop[0]}:{crop[1]}:{crop[2]}:0,' if crop else '') + SCALE + ',format=yuv420p'
    src = ['-framerate', '24', '-i', str(SRC / 'loop_frames/%04d.png')]
    ff(src + ['-vf', vf, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '19', '-profile:v', 'high',
              '-tune', 'film', '-g', '97', '-movflags', '+faststart', '-an'] + TAGS + [str(LOOP / f'{name}.h264.mp4')])
    ff(src + ['-vf', vf, '-c:v', 'libsvtav1', '-preset', '4', '-crf', '30', '-g', '97',
              '-svtav1-params', 'tune=0:enable-overlays=1', '-movflags', '+faststart', '-an'] + TAGS
       + [str(LOOP / f'{name}.av1.mp4')])


def save(im, stem, avif_q=62, jpg_q=84):
    im.save(f'{stem}.avif', quality=avif_q, speed=4)
    im.convert('RGB').save(f'{stem}.jpg', quality=jpg_q, optimize=True, progressive=True)


def main():
    LOOP.mkdir(parents=True, exist_ok=True)
    STILLS.mkdir(parents=True, exist_ok=True)
    data = json.loads((OUT / 'data.json').read_text())
    cx = data['crop_x'][-1]
    cw = data['crop_w']

    first = Image.open(SRC / 'loop_frames/0000.png').convert('RGB')
    save(first, LOOP / 'poster-w1920', avif_q=60)
    save(first.crop((cx, 0, cx + cw, 1080)), LOOP / 'poster-p544', avif_q=60)
    encode(None, 'loop-w1920')
    encode((cw, 1080, cx), 'loop-p544')

    for key, f in KEYS.items():
        im = Image.open(SRC / f'frames/{f:04d}.png').convert('RGB')
        save(im, STILLS / f'{key}-w1920')
        save(im.resize((960, 540), Image.LANCZOS), STILLS / f'{key}-w960', avif_q=60, jpg_q=82)
    for p in sorted(LOOP.iterdir()) + sorted(STILLS.iterdir()):
        print(p.name, p.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
