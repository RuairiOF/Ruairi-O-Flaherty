import type { Tone } from './navState'
import { toneFor, type Rect, type ToneSampler } from './tone'

/** Half the width of the soft edge where the ink and white copies meet, in px. */
const FEATHER = 6
/** How closely the edge follows the picture: the time constant, in seconds. */
const LAG = 0.07

const setMask = (el: HTMLElement, value: string) => {
  el.style.setProperty('-webkit-mask-image', value)
  el.style.setProperty('mask-image', value)
}

const px = (v: number) => `${v.toFixed(1)}px`

/**
 * A block of words over the film, drawn twice: once in ink and once in white.
 * The white copy shows between `a` and `b` (measured down from the top of the
 * block) and the ink copy everywhere else, so a line the waterline runs
 * through is ink above the water and white below it. When the picture under
 * the block is all one brightness, the whole block takes one colour, and a
 * change of colour sweeps through it rather than flicking over.
 */
export class Waterline {
  /** Where the words sit on the stage; across, only as far as the text reaches. */
  rect: Rect | null = null
  /** Whether the block is on screen, so its edge should follow the picture. */
  live = false
  private h = 0
  private pad = 0
  private a = 0
  private b = 0
  private ta = 0
  private tb = 0
  private aimed = false
  private split = false
  private tone: Tone | undefined
  private drawn = ''
  private readonly rows = new Float32Array(48)

  constructor(
    readonly el: HTMLElement,
    readonly ink: HTMLElement,
    readonly lit: HTMLElement,
    /** The chapter the words belong to, or -1 for the opening words. */
    readonly group: number,
  ) {}

  measure(box: Rect | null, across: { x: number; w: number } | null) {
    if (!box) {
      this.rect = null
      return
    }
    this.rect = { x: across?.x ?? box.x, y: box.y, w: across?.w ?? box.w, h: box.h }
    this.h = box.h
    // each copy reaches past the words (for accents and the soft halo), by this much
    this.pad = parseFloat(getComputedStyle(this.ink).paddingTop) || 0
    this.drawn = ''
    if (!this.aimed) this.a = this.b = this.ta = this.tb = this.below()
  }

  /** A position past the bottom of the block, where an empty white band can wait. */
  private below() {
    return this.h + this.pad + FEATHER + 1
  }

  /** Reads the picture under the words and decides where the white copy belongs. */
  aim(sampler: ToneSampler, img: Rect, clip: Rect) {
    const r = this.rect
    if (!r) return
    this.aimed = true
    const rows = this.rows
    const n = Math.max(4, Math.min(rows.length, Math.round(r.h / 6)))
    let total = 0
    for (let k = 0; k < n; k++) {
      rows[k] = sampler.along(r.y + ((k + 0.5) / n) * r.h, r.x, r.w, img, clip)
      total += rows[k]
    }

    // the level that best divides the block into a lighter part and a darker part
    let best = 0
    let gap = 0
    let above = 0
    let below = 0
    let sum = 0
    for (let j = 1; j < n; j++) {
      sum += rows[j - 1]
      const up = sum / j
      const down = (total - sum) / (n - j)
      const g = Math.abs(up - down)
      if (g > gap) {
        gap = g
        best = j
        above = up
        below = down
      }
    }
    const lo = Math.min(above, below)
    const hi = Math.max(above, below)
    // a clear edge to start with (in L*); once split, the block stays split a little longer
    this.split = best > 0 && (this.split ? gap > 12 && lo < 72 && hi > 72 : gap > 18 && lo < 69 && hi > 76)

    const h = this.h
    const far = this.pad + FEATHER + 1
    if (this.split) {
      // where the brightness crosses halfway, nearest the dividing row
      const mid = (above + below) / 2
      const guess = (best / n) * h
      let y = guess
      let nearest = Infinity
      for (let k = 0; k < n - 1; k++) {
        const p0 = rows[k]
        const p1 = rows[k + 1]
        if (p0 === p1 || (p0 - mid) * (p1 - mid) > 0) continue
        const at = ((k + 0.5 + (mid - p0) / (p1 - p0)) / n) * h
        if (Math.abs(at - guess) < nearest) {
          nearest = Math.abs(at - guess)
          y = at
        }
      }
      if (below < above) {
        this.ta = y
        this.tb = h + far
      } else {
        this.ta = -far
        this.tb = y
      }
      const white = below < above ? h - y : y
      this.tone = white >= h / 2 ? 'light' : 'ink'
      return
    }
    this.tone = toneFor(total / n, this.tone)
    if (this.tone === 'light') {
      this.ta = -far
      this.tb = h + far
    } else {
      this.ta = this.tb = this.below()
    }
  }

  /** Moves the edge toward where it belongs. Returns true while it is still moving. */
  step(dt: number, snap: boolean): boolean {
    if (snap) {
      this.a = this.ta
      this.b = this.tb
    } else {
      const k = 1 - Math.exp(-dt / LAG)
      this.a += (this.ta - this.a) * k
      this.b += (this.tb - this.b) * k
      if (Math.abs(this.ta - this.a) < 0.3) this.a = this.ta
      if (Math.abs(this.tb - this.b) < 0.3) this.b = this.tb
    }
    this.paint()
    return this.a !== this.ta || this.b !== this.tb
  }

  private paint() {
    // in the copies' own boxes, which start `pad` above the words
    const a = this.a + this.pad
    const b = this.b + this.pad
    const key = `${a.toFixed(1)} ${b.toFixed(1)}`
    if (key === this.drawn) return
    this.drawn = key
    const f = FEATHER
    setMask(
      this.lit,
      `linear-gradient(to bottom, transparent ${px(a - f)}, #000 ${px(a + f)}, #000 ${px(b - f)}, transparent ${px(b + f)})`,
    )
    setMask(
      this.ink,
      `linear-gradient(to bottom, #000 ${px(a - f)}, transparent ${px(a + f)}, transparent ${px(b - f)}, #000 ${px(b + f)})`,
    )
  }
}
