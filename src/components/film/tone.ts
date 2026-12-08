import type { Tone } from './navState'

/**
 * Brightness here is lightness as the eye sees it (CIE L*, 0 to 100), so a
 * mid blue and a mid grey of the same lightness count the same.
 * The page's paper, for anything that falls outside the picture:
 */
export const PAPER_L = 96

/**
 * Where white text starts to read better than ink. White and ink read about
 * equally well near L* 69; the white text's dark halo lifts it further, so
 * the change comes a little higher.
 */
const EVEN = 72

/**
 * Ink or white for text over a given lightness. There is a dead band around
 * the even point, so text does not flicker between the two as the film moves
 * through mid-tones.
 */
export function toneFor(l: number, prev: Tone | undefined): Tone {
  if (prev === 'light') return l > EVEN + 5 ? 'ink' : 'light'
  if (prev === 'ink') return l < EVEN - 4 ? 'light' : 'ink'
  return l < EVEN ? 'light' : 'ink'
}

/** sRGB 0 to 255 to linear light, worked out once. */
const LINEAR = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** CIE L* from relative luminance. */
const lightness = (y: number) => (y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y)

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * A thumbnail of the frame on screen, read back as brightness values, so the
 * text over the film can take ink or white from the picture underneath it.
 * Works the same for any film: nothing is worked out in advance.
 */
export class ToneSampler {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D | null
  private light: Float32Array
  private ready = false

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.canvas = document.createElement('canvas')
    this.canvas.width = w
    this.canvas.height = h
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true, alpha: false })
    this.light = new Float32Array(w * h)
  }

  /** Reads the lightness of a frame. A few thousand pixels, so well under a millisecond. */
  read(source: CanvasImageSource) {
    const ctx = this.ctx
    if (!ctx) return
    try {
      ctx.drawImage(source, 0, 0, this.w, this.h)
      const px = ctx.getImageData(0, 0, this.w, this.h).data
      for (let i = 0, j = 0; i < this.light.length; i++, j += 4) {
        this.light[i] = lightness(0.2126 * LINEAR[px[j]] + 0.7152 * LINEAR[px[j + 1]] + 0.0722 * LINEAR[px[j + 2]])
      }
      this.ready = true
    } catch {
      this.ready = false
    }
  }

  get hasFrame() {
    return this.ready
  }

  /**
   * Brightness at a point on screen, blended between the four nearest
   * samples, so a line across the picture can be placed between them.
   * Anything outside the picture counts as paper.
   */
  at(x: number, y: number, img: Rect, clip: Rect): number {
    if (!this.ready) return PAPER_L
    if (x < clip.x || y < clip.y || x > clip.x + clip.w || y > clip.y + clip.h) return PAPER_L
    const u = ((x - img.x) / img.w) * this.w - 0.5
    const v = ((y - img.y) / img.h) * this.h - 0.5
    if (u < -0.5 || v < -0.5 || u > this.w - 0.5 || v > this.h - 0.5) return PAPER_L
    const u0 = Math.min(this.w - 1, Math.max(0, Math.floor(u)))
    const v0 = Math.min(this.h - 1, Math.max(0, Math.floor(v)))
    const u1 = Math.min(this.w - 1, u0 + 1)
    const v1 = Math.min(this.h - 1, v0 + 1)
    const fu = Math.min(1, Math.max(0, u - u0))
    const fv = Math.min(1, Math.max(0, v - v0))
    const L = this.light
    const top = L[v0 * this.w + u0] * (1 - fu) + L[v0 * this.w + u1] * fu
    const bottom = L[v1 * this.w + u0] * (1 - fu) + L[v1 * this.w + u1] * fu
    return top * (1 - fv) + bottom * fv
  }

  /** Average brightness along a level line from `x` to `x + w`. */
  along(y: number, x: number, w: number, img: Rect, clip: Rect, n = 12): number {
    let sum = 0
    for (let i = 0; i < n; i++) sum += this.at(x + ((i + 0.5) / n) * w, y, img, clip)
    return sum / n
  }

  /**
   * Average brightness of a screen rectangle, given where the picture is drawn
   * (`img`) and the part of the screen it is visible in (`clip`), both in the
   * same coordinates as `r`. Anything outside the picture counts as paper.
   */
  average(r: Rect, img: Rect, clip: Rect): number {
    if (!this.ready) return PAPER_L
    const steps = 6
    let sum = 0
    let n = 0
    for (let iy = 0; iy < steps; iy++) {
      for (let ix = 0; ix < steps; ix++) {
        const x = r.x + ((ix + 0.5) / steps) * r.w
        const y = r.y + ((iy + 0.5) / steps) * r.h
        n++
        if (x < clip.x || y < clip.y || x > clip.x + clip.w || y > clip.y + clip.h) {
          sum += PAPER_L
          continue
        }
        const u = Math.floor(((x - img.x) / img.w) * this.w)
        const v = Math.floor(((y - img.y) / img.h) * this.h)
        if (u < 0 || v < 0 || u >= this.w || v >= this.h) {
          sum += PAPER_L
          continue
        }
        sum += this.light[v * this.w + u]
      }
    }
    return n ? sum / n : PAPER_L
  }
}
