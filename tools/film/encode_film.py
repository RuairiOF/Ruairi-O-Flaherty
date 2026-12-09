"""Encode the homepage film as chunked H.264 for the scroll player (src/film/h264.worker.ts).

Each profile is one x264 encode of the whole 48 fps sequence (tools/film/seq48.py) with a closed group of pictures
every GOP frames and no scene cuts, so every group decodes on its own. The groups are cut into one file each:

  public/film/<cut>/h264-<hash>/<profile>/NNN.bin
      'FLM1', u16 sample count, then per sample (decode order) u32 size, u16 frame within the chunk, u8 flags
      (1 = key frame); then the samples themselves (AVCC: length-prefixed NAL units), in decode order.
  src/content/film-h264.json
      the chunks' folder, frame count, frames per chunk, and per profile the codec string, picture size,
      avcC decoder description (base64), each chunk's size in bytes, and where its key frame ends (header and
      first sample), so a slow connection can fetch the key frames alone with a range request.

The folder name carries a hash of the chunks, so a new encode never mixes with files a browser has cached.
The settings keep fine detail (psy-rd with trellis, light deblocking, no DCT decimation): at CRF 21 the descent
keeps about 93% of the masters' fine detail at about 42 KB a frame, against 77% at 85 KB for AVIF q52.
Detail kept on the v12j cut (tools/film/retention.py; colour measured on the 4:2:0 grid): luma 96.8%, colour 66.9%.
The blueprint drawing (K2 to K4), which ROF found fuzzy in the AVIF, keeps 100.7% of its luma and 63.8% of its colour
detail, against 88.1% and 53.7% for AVIF q52. Its colour is below the rest (67.7%) only because the drawing's fine
colour edges are more than 4:2:0 can hold (a lossless 4:2:0 encode keeps 69% there, 82-85% elsewhere), so it gets
no zone (ZONES). Tried and left off: chroma-qp-offset=-3 (+5 points of colour there, +8% bytes) and a zone one CRF
step lower over the drawing on top of it (+14% bytes there, 1 more point). That stretch is the film's heaviest, and
with either a steady wheel at 20 Mbit/s fell further behind in it: a mean miss of 4.0-4.1 frames over three runs,
against 2.8-3.7 without.

  ~/Projects/homepage-film/.venv/bin/python tools/film/encode_film.py [--profiles w1920,w1280,p544]
"""
import argparse, base64, hashlib, json, os, re, shutil, subprocess, sys, time
from collections import deque
from itertools import islice
from multiprocessing import Pool

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seq48  # noqa: E402
from cut import keys  # noqa: E402
from track import CW, crop_x  # noqa: E402

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
WORK = os.environ.get('FILM_WORK', '/Volumes/Storage/work-site-v2/h264')
GOP = 32
PROFILES = {
    'w1920': {'size': (1920, 1080), 'crf': 21},
    'w1280': {'size': (1280, 720), 'crf': 20},
    'p544': {'size': (CW, 1080), 'crf': 20},
}
X264 = ('keyint={g}:min-keyint={g}:scenecut=0:open-gop=0:bframes=3:b-pyramid=normal:deblock=-2,-2:'
        'psy-rd=1.0,0.25:aq-mode=3:aq-strength=0.8:no-dct-decimate=1:level=4.2')
# (first 48 fps frame, last, CRF change), e.g. [(2 * keys()['K2'], 2 * keys()['K4'], -1)] for the blueprint drawing.
ZONES: list[tuple[int, int, int]] = []
TAGS = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']
SCALE = 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int'



def render(task):
    """Frame j, cut for every profile, as raw RGB bytes."""
    j, profiles, target = task
    img, _ = seq48.frame(j, target)
    out = {}
    for p in profiles:
        if p == 'w1920':
            out[p] = img.tobytes()
        elif p == 'w1280':
            out[p] = img.resize(PROFILES[p]['size'], Image.LANCZOS).tobytes()
        elif p == 'p544':
            x = crop_x(j)
            out[p] = img.crop((x, 0, x + CW, 1080)).tobytes()
    return j, out


def zones(profile):
    crf = PROFILES[profile]['crf']
    return ':zones=' + '/'.join(f'{a},{b},crf={crf + d}' for a, b, d in ZONES) if ZONES else ''


def ffmpeg(profile, path):
    w, h = PROFILES[profile]['size']
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
           '-s', f'{w}x{h}', '-framerate', '48', '-i', '-', '-vf', SCALE + ',format=yuv420p',
           '-c:v', 'libx264', '-preset', 'veryslow', '-profile:v', 'high', '-crf', str(PROFILES[profile]['crf']),
           '-x264-params', X264.format(g=GOP) + zones(profile), '-an'] + TAGS + [path]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE)


def avcc(mp4: bytes) -> bytes:
    i = mp4.find(b'avcC')
    if i < 4:
        raise SystemExit('no avcC box in the encode')
    size = int.from_bytes(mp4[i - 4:i], 'big')
    return mp4[i + 4:i - 4 + size]


def packets(path):
    """(pts frame, size, file offset, key) per packet, in decode (file) order."""
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'packet=pts,size,pos,flags', '-of', 'csv=p=0', path],
                         check=True, capture_output=True, text=True).stdout
    tb = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=time_base',
                         '-of', 'csv=p=0', path], check=True, capture_output=True, text=True).stdout.strip()
    num, den = (int(v) for v in tb.split('/'))
    rows = []
    for line in out.split():
        pts, size, pos, flags = line.split(',')[:4]
        rows.append((int(pts) * num * 48 / den, int(size), int(pos), 'K' in flags))
    first = min(r[0] for r in rows)
    return [(int(round(r[0] - first)), r[1], r[2], r[3]) for r in rows]


def chunk(path, out_dir, n):
    """Cut an encode into one file per group of pictures. Returns (codec, description, chunk sizes, key ends)."""
    data = open(path, 'rb').read()
    desc = avcc(data)
    codec = 'avc1.' + desc[1:4].hex()
    pk = packets(path)
    if len(pk) != n or sorted(p[0] for p in pk) != list(range(n)):
        raise SystemExit(f'{path}: {len(pk)} packets for {n} frames')
    groups = []
    for p in pk:
        if p[3]:
            groups.append([])
        groups[-1].append(p)
    sizes, keys = [], []
    os.makedirs(out_dir, exist_ok=True)
    for c, g in enumerate(groups):
        first = c * GOP
        frames = sorted(p[0] for p in g)
        if frames != list(range(first, min(first + GOP, n))):
            raise SystemExit(f'group {c} holds frames {frames[0]}..{frames[-1]}, not a closed group of {GOP}')
        head = bytearray(b'FLM1') + len(g).to_bytes(2, 'little')
        body = bytearray()
        for f, size, pos, key in g:
            head += size.to_bytes(4, 'little') + (f - first).to_bytes(2, 'little') + bytes([1 if key else 0])
            body += data[pos:pos + size]
        blob = bytes(head + body)
        with open(os.path.join(out_dir, f'{c:03d}.bin'), 'wb') as fh:
            fh.write(blob)
        sizes.append(len(blob))
        if not g[0][3]:
            raise SystemExit(f'group {c} does not start with its key frame')
        keys.append(len(head) + g[0][1])
    return codec, base64.b64encode(desc).decode(), sizes, keys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--profiles', default='w1920,w1280,p544')
    ap.add_argument('--procs', type=int, default=6)
    ap.add_argument('--reuse', action='store_true', help='cut the existing encodes in FILM_WORK again')
    a = ap.parse_args()
    profiles = [p for p in a.profiles.split(',') if p]
    n = seq48.n48()
    seq48.check_rife()
    os.makedirs(WORK, exist_ok=True)
    t0 = time.time()
    mp4 = {p: os.path.join(WORK, f'{p}.mp4') for p in profiles}
    if not a.reuse:
        js = list(range(n))
        targets = {}
        if seq48.SHARPEN:
            with Pool(a.procs) as pool:
                ks = seq48.masters_needed(js)
                sharp = dict(zip(ks, pool.map(seq48.master_sharpness, ks, chunksize=8)))
            targets = seq48.targets_for(js, sharp)
        print(f'{n} frames from {seq48.n24()} masters, in-betweens {"sharpened" if seq48.SHARPEN else "as RIFE made them"}',
              flush=True)
        enc = {p: ffmpeg(p, mp4[p]) for p in profiles}
        # A sliding window of frames in flight, in order: Pool.imap would render the whole film ahead of the
        # encoders and hold it all in memory.
        with Pool(a.procs) as pool:
            tasks = iter([(j, profiles, targets.get(j)) for j in js])
            pending = deque(pool.apply_async(render, (t,)) for t in islice(tasks, 4 * a.procs))
            while pending:
                j, out = pending.popleft().get()
                nxt = next(tasks, None)
                if nxt is not None:
                    pending.append(pool.apply_async(render, (nxt,)))
                for p in profiles:
                    enc[p].stdin.write(out[p])
                if j % 200 == 0:
                    print(f'{j}/{n} frames, {time.time() - t0:.0f}s', flush=True)
        for p in profiles:
            enc[p].stdin.close()
            if enc[p].wait() != 0:
                raise SystemExit(f'ffmpeg failed for {p}')
        print(f'encoded in {time.time() - t0:.0f}s', flush=True)

    base = seq48.film_base()
    stage = os.path.join(WORK, 'chunks')
    shutil.rmtree(stage, ignore_errors=True)
    index_path = os.path.join(REPO, 'src', 'content', 'film-h264.json')
    old = json.load(open(index_path)) if os.path.exists(index_path) else {}
    out = {'frames': n, 'fps': 48, 'gop': GOP, 'profiles': dict(old.get('profiles', {}))}
    if old.get('frames') != n:
        out['profiles'] = {}
    for p in profiles:
        codec, desc, sizes, keys = chunk(mp4[p], os.path.join(stage, p), n)
        w, h = PROFILES[p]['size']
        out['profiles'][p] = {'codec': codec, 'width': w, 'height': h, 'description': desc, 'chunks': sizes,
                              'keys': keys}
        tot = sum(sizes)
        print(f'{p}: {codec}, {len(sizes)} chunks, {tot / 1e6:.1f} MB, {tot / n / 1024:.1f} KB a frame', flush=True)

    # Profiles not encoded this time keep their chunks from the folder in use.
    prev = os.path.join(REPO, 'public', old['base'].lstrip('/')) if old.get('base') else None
    for p in out['profiles']:
        if p not in profiles:
            if not prev or not os.path.isdir(os.path.join(prev, p)):
                raise SystemExit(f'{p} is in the index but its chunks are missing: encode it too')
            shutil.copytree(os.path.join(prev, p), os.path.join(stage, p))
    h = hashlib.sha256()
    for p in sorted(out['profiles']):
        for f in sorted(os.listdir(os.path.join(stage, p))):
            h.update(open(os.path.join(stage, p, f), 'rb').read())
    name = 'h264-' + h.hexdigest()[:8]
    dest = os.path.join(REPO, 'public', base.lstrip('/'), name)
    if prev and os.path.abspath(prev) != os.path.abspath(dest):
        shutil.rmtree(prev, ignore_errors=True)
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(stage, dest)
    out['base'] = f'{base}/{name}'
    with open(index_path, 'w') as fh:
        json.dump(out, fh, separators=(',', ':'))
        fh.write('\n')
    print(f'wrote {out["base"]} and src/content/film-h264.json in {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
