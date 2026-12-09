// Where the film's files live under public/. Frames are immutable: a new cut gets a new folder.

export const FILM_BASE = '/film/v12j'

export const LOOP = {
  wide: {
    av1: `${FILM_BASE}/loop/loop-w1920.av1.mp4`,
    h264: `${FILM_BASE}/loop/loop-w1920.h264.mp4`,
    posterAvif: `${FILM_BASE}/loop/poster-w1920.avif`,
    posterJpg: `${FILM_BASE}/loop/poster-w1920.jpg`,
  },
  phone: {
    av1: `${FILM_BASE}/loop/loop-p544.av1.mp4`,
    h264: `${FILM_BASE}/loop/loop-p544.h264.mp4`,
    posterAvif: `${FILM_BASE}/loop/poster-p544.avif`,
    posterJpg: `${FILM_BASE}/loop/poster-p544.jpg`,
  },
}

/** Keyframe stills, for reduced motion, save-data and link previews. */
export const STILLS = ['K1', 'K3', 'K6', 'K7', 'K8'] as const
export type StillKey = (typeof STILLS)[number] | 'K2' | 'K4' | 'K4B' | 'K5'
export const still = (
  key: StillKey,
  width: 1920 | 960 = 1920,
  ext: 'avif' | 'jpg' = 'avif'
) => `${FILM_BASE}/stills/${key}-w${width}.${ext}`

export type Profile = 'w1920' | 'w1280' | 'p544'
export const frameUrl = (profile: Profile, index: number) =>
  `${FILM_BASE}/${profile}/${String(index).padStart(4, '0')}.avif`
