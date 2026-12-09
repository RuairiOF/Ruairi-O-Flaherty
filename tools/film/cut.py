"""The cut of the homepage film: its keyframes and clips, read from the film session's film_v12.json.

Every table tied to a point in the film names that point as a clip and a fraction of it (keyframe to keyframe) or as
a keyframe, never as a frame number, so a new cut whose clips have other lengths moves everything with it. Clips that
come back unchanged map exactly; a re-rendered clip maps to the same share of its length, which is close and needs
checking by eye (contact sheets: track.py --sheet, and the callout shots).

FILM_JSON overrides the path to film_v12.json. The v12j cut renamed two keyframes (K6P, K7P: the printing and
projects frames of the new printing shots); the site keeps calling them K6 and K7.

    from cut import keys, clips, at, where
    at('C', 0.5)        # master frame halfway through clip C
    where(575)          # ('C', 0.126...)
"""
import json
import os
from functools import lru_cache
from pathlib import Path

FILM_JSON = Path(os.environ.get('FILM_JSON', Path.home() / 'Projects/homepage-film/v12/out_v12j/film_v12.json'))
ALIASES = {'K6P': 'K6', 'K7P': 'K7'}


@lru_cache(maxsize=1)
def film() -> dict:
    return json.loads(FILM_JSON.read_text())


def keys() -> dict[str, int]:
    """Keyframe name -> master frame (24 fps)."""
    return {ALIASES.get(k['key'], k['key']): k['frame'] for k in film()['keyframes']}


def clips() -> dict[str, tuple[int, int]]:
    """Clip name -> (first keyframe, last keyframe) in master frames. Neighbouring clips share a keyframe."""
    k = keys()
    return {c['clip']: (k[ALIASES.get(c['from'], c['from'])], k[ALIASES.get(c['to'], c['to'])]) for c in film()['clips']}


def masters() -> int:
    return int(film()['frames'])


def at(clip: str, s: float) -> float:
    """Fractional master frame at share s (0 at the clip's first keyframe, 1 at its last) of a clip."""
    a, b = clips()[clip]
    return a + s * (b - a)


def where(master: float) -> tuple[str, float]:
    """The clip and share for a master frame (the inverse of at; a shared keyframe belongs to the earlier clip)."""
    for name, (a, b) in clips().items():
        if a <= master <= b:
            return name, (master - a) / (b - a)
    raise ValueError(f'master frame {master} is outside the film')


if __name__ == '__main__':
    print('masters', masters())
    for name, (a, b) in clips().items():
        print(f'{name:3} {a:4d}-{b:4d} ({b - a} frames)')
