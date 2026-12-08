/**
 * The film at the top of the homepage.
 *
 * Its frames are AVIF stills in public/film/<id>/: `d/` holds the 1920x1080
 * frames and `m/` the phone crops, both numbered from f0000.avif and stored at
 * `fps` frames a second. To put a new film on the site, export it in the same
 * format and change this one line:
 */
export const FILM: FilmSource = { id: 'v3', frames: 1229, fps: 48, caption: 'A column printed beside the original', webp: true }

export interface FilmSource {
  /** Folder under public/film. */
  id: string
  /** Frames in each folder. */
  frames: number
  /** Frames stored per second of footage. */
  fps: number
  /** Shown under the film once it has become a picture beside the About text. */
  caption?: string
  /** The folder also has fallback/d0000.webp and fallback/m0000.webp, for browsers without AVIF. */
  webp?: boolean
}

export const FILM_DIR = `/film/${FILM.id}`
export const FILM_SECONDS = FILM.frames / FILM.fps
