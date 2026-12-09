// The homepage scroll film. Every animation frame it reads the scroll position, works out the exact
// 48 fps frame for it (no easing, no blending) and draws that frame on a canvas. Frames are fetched and
// decoded in a worker; the page keeps a window of decoded frames around the reader. At the last frame the
// closing loop video takes over from the canvas, showing the identical picture, and starts playing.

import { LAST, UNITS, frame48, masterAt } from './timeline'
import { FILM_BASE, LOOP, type Profile } from './assets'
import type { FromWorker, ToWorker } from './loader.worker'
import { ORDER, onTick } from '../lib/ticker'
import { scrollTarget } from '../lib/smooth'

export interface FilmData {
  frames: number
  crop_w: number
  size: [number, number]
  crop_x: number[]
  luma: {
    wide: Record<'navL' | 'navR' | 'textL' | 'cornerL' | 'cornerR', number[]>
    tall: Record<'nav' | 'top' | 'low' | 'corner', number[]>
  }
}

export interface FrameState {
  /** Scroll position in viewport heights from the top of the film. */
  u: number
  /** Fractional master (24 fps) frame. */
  t: number
  /** Wanted 48 fps frame. */
  index: number
  /** Frame actually on screen. */
  drawn: number
}

export type Tone = 'ink' | 'light'

/** A screen rectangle in CSS pixels. */
export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

// luma.bin (tools/film/luma_bands.py): per master frame, 6 rows x 32 columns of mean luma over the top and
// bottom bands of the 1920 x 1080 frame. Cells are 60 x 72 px; rows 0-2 cover y 0-216, rows 3-5 y 864-1080.
const BAND_COLS = 32
const BAND_CELLS = 6 * BAND_COLS

interface Probe {
  ticks: number
  moving: number
  exact: number
  offBy1: number
  maxOff: number
  longTasks: number
  firstExactAt: number
  log: [number, number, number][]
}

const CAP: Record<Profile, number> = { w1920: 40, w1280: 64, p544: 64 }
const SRC_W: Record<Profile, number> = { w1920: 1920, w1280: 1280, p544: 544 }
const SRC_H: Record<Profile, number> = { w1920: 1080, w1280: 720, p544: 1080 }

export function chooseProfile(
  w: number,
  h: number
): { profile: Profile; tracked: boolean } {
  const aspect = w / h
  if (aspect <= 0.62) return { profile: 'p544', tracked: false }
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const coverW = Math.max(w, (h * 16) / 9) * dpr
  const c = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; downlink?: number }
    }
  ).connection
  const slow =
    !!c &&
    (c.effectiveType === '2g' ||
      c.effectiveType === '3g' ||
      (c.downlink !== undefined && c.downlink < 2.5))
  return {
    profile: coverW > 1400 && !slow ? 'w1920' : 'w1280',
    tracked: aspect < 1.25,
  }
}

export class FilmPlayer {
  private section: HTMLElement
  private stage: HTMLElement
  private canvas: HTMLCanvasElement
  private video: HTMLVideoElement
  private ctx: CanvasRenderingContext2D
  private onFrame: (s: FrameState) => void
  private onFail: () => void
  private decoded = 0
  private errors = 0
  private data: FilmData | null = null
  private worker: Worker | null = null
  private bitmaps = new Map<number, ImageBitmap>()
  private profile: Profile = 'w1280'
  private tracked = false
  private cssW = 0
  private cssH = 0
  private dpr = 1
  private unitPx = 1
  private top = 0
  private offTick: (() => void) | null = null
  private running = false
  private wanted = -1
  private drawn = -1
  private lastScroll = -1
  private lastFocus = -1
  private lastStride = 1
  private dir = 1
  private velocity = 0
  /** Frames and pixels moved on the last tick that moved: the size of a wheel notch. */
  private jump = 0
  /** Where the reader was in the film on the last frame, in screen heights. */
  private lastU = NaN
  private jumpPx = 0
  private movedY = 0
  private hasFrame = false
  private videoShown = false
  private videoReady = false
  private videoLoading = false
  private destroyed = false
  private resizeObs: ResizeObserver | null = null
  private longTaskObs: PerformanceObserver | null = null
  private tones = {
    left: 'light' as Tone,
    right: 'light' as Tone,
    cornerL: 'light' as Tone,
    cornerR: 'light' as Tone,
  }
  private bands: Uint8Array | null = null
  readonly probe: Probe = {
    ticks: 0,
    moving: 0,
    exact: 0,
    offBy1: 0,
    maxOff: 0,
    longTasks: 0,
    firstExactAt: 0,
    log: [],
  }

  constructor(opts: {
    section: HTMLElement
    stage: HTMLElement
    canvas: HTMLCanvasElement
    video: HTMLVideoElement
    onFrame: (s: FrameState) => void
    /** The browser cannot show the frames (no AVIF, no workers): the page falls back to stills. */
    onFail?: () => void
  }) {
    this.section = opts.section
    this.stage = opts.stage
    this.canvas = opts.canvas
    this.video = opts.video
    this.onFrame = opts.onFrame
    this.onFail = opts.onFail ?? (() => undefined)
    const ctx = this.canvas.getContext('2d', {
      alpha: false,
      desynchronized: false,
    })
    if (!ctx) throw new Error('no 2d context')
    this.ctx = ctx
    this.measure()
    this.resizeObs = new ResizeObserver(() => this.onResize())
    this.resizeObs.observe(this.stage)
    try {
      this.longTaskObs = new PerformanceObserver(list => {
        this.probe.longTasks += list.getEntries().length
      })
      this.longTaskObs.observe({ type: 'longtask', buffered: false })
    } catch {
      this.longTaskObs = null
    }
    this.video.addEventListener('loadeddata', this.onVideoData)
    ;(window as unknown as { __film?: FilmPlayer }).__film = this
    fetch(`${FILM_BASE}/data.json`)
      .then(r => r.json())
      .then((d: FilmData) => {
        if (this.destroyed) return
        this.data = d
        this.startWorker()
        this.start()
      })
      .catch(() => {
        if (!this.destroyed) this.onFail()
      })
    fetch(`${FILM_BASE}/luma.bin`)
      .then(r =>
        r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))
      )
      .then(b => {
        this.bands = new Uint8Array(b)
      })
      .catch(() => undefined)
  }

  /** How bright the film is under a screen rectangle in frame `index`, 0-255, weighted towards the brightest
   *  part (white text fails on the brightest spot). NaN when unknown. */
  lumaUnder(rect: Rect, index: number): number {
    const b = this.bands
    if (!b || !this.data) return NaN
    const m = Math.max(
      0,
      Math.min(Math.floor(b.length / BAND_CELLS) - 1, Math.round(index / 2))
    )
    const map = this.frameMap(index)
    let max = -1
    let sum = 0
    let n = 0
    for (let iy = 0; iy < 3; iy++) {
      for (let ix = 0; ix < 6; ix++) {
        const x = rect.left + ((rect.right - rect.left) * (ix + 0.5)) / 6
        const y = rect.top + ((rect.bottom - rect.top) * (iy + 0.5)) / 3
        const fx = (map.sx + x / map.scale) * map.k + map.off
        const fy = (map.sy + y / map.scale) * map.k
        let row = -1
        if (fy >= 0 && fy < 216) row = Math.floor(fy / 72)
        else if (fy >= 864 && fy < 1080) row = 3 + Math.floor((fy - 864) / 72)
        if (row < 0) continue
        const col = Math.max(0, Math.min(BAND_COLS - 1, Math.floor(fx / 60)))
        const v = b[m * BAND_CELLS + row * BAND_COLS + col]
        sum += v
        n++
        if (v > max) max = v
      }
    }
    return n ? 0.6 * max + 0.4 * (sum / n) : NaN
  }

  /** Where a point of the 1920 x 1080 picture of frame `index` is on screen, in CSS px (crop and scale included). */
  toScreen(x: number, y: number, index: number): { x: number; y: number } {
    const map = this.frameMap(index)
    return {
      x: ((x - map.off) / map.k - map.sx) * map.scale,
      y: (y / map.k - map.sy) * map.scale,
    }
  }

  /** Where the screen sits on the source frame: source rect origin and CSS px per source px. */
  private frameMap(index: number): {
    sx: number
    sy: number
    scale: number
    k: number
    off: number
  } {
    const sw0 = SRC_W[this.profile]
    const sh0 = SRC_H[this.profile]
    const scale = Math.max(this.cssW / sw0, this.cssH / sh0)
    const sw = this.cssW / scale
    const sh = this.cssH / scale
    let sx = (sw0 - sw) / 2
    if (this.tracked && this.data) {
      const k = sw0 / 1920
      const centre = (this.data.crop_x[index] + this.data.crop_w / 2) * k
      sx = Math.max(0, Math.min(sw0 - sw, centre - sw / 2))
    }
    const sy = (sh0 - sh) / 2
    const k = this.profile === 'w1280' ? 1.5 : 1
    const off =
      this.profile === 'p544' && this.data ? this.data.crop_x[index] : 0
    return { sx, sy, scale, k, off }
  }

  /** Scroll position (document y) for a scroll unit. */
  scrollYFor(u: number): number {
    return Math.round(this.top + u * this.unitPx)
  }

  /** Colour for the navbar and the readouts, from the measured brightness of the frame on screen. */
  tone(): { left: Tone; right: Tone; cornerL: Tone; cornerR: Tone } {
    return this.tones
  }

  start(): void {
    if (this.running || this.destroyed) return
    this.running = true
    this.offTick = onTick(this.tick, ORDER.film)
  }

  stop(): void {
    this.running = false
    this.offTick?.()
    this.offTick = null
  }

  destroy(): void {
    this.destroyed = true
    this.stop()
    this.worker?.terminate()
    this.worker = null
    this.bitmaps.forEach(b => b.close())
    this.bitmaps.clear()
    this.resizeObs?.disconnect()
    this.longTaskObs?.disconnect()
    this.video.removeEventListener('loadeddata', this.onVideoData)
    this.video.pause()
    const w = window as unknown as { __film?: FilmPlayer }
    if (w.__film === this) delete w.__film
  }

  resetProbe(): void {
    Object.assign(this.probe, {
      ticks: 0,
      moving: 0,
      exact: 0,
      offBy1: 0,
      maxOff: 0,
      longTasks: 0,
      firstExactAt: 0,
      log: [],
    })
  }

  private measure() {
    const r = this.stage.getBoundingClientRect()
    this.cssW = Math.max(1, Math.round(r.width))
    this.cssH = Math.max(1, Math.round(r.height))
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.unitPx = this.cssH
    this.top = this.section.getBoundingClientRect().top + window.scrollY
    const w = Math.round(this.cssW * this.dpr)
    const h = Math.round(this.cssH * this.dpr)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    this.ctx.imageSmoothingEnabled = true
    this.ctx.imageSmoothingQuality = 'high'
  }

  private onResize() {
    const before = this.profile
    const unitBefore = this.unitPx
    this.measure()
    // Keep the reader at the same point of the film when the screen changes shape (a phone turned on its side):
    // the same scroll offset in pixels would otherwise land in another chapter.
    const u = this.lastU
    if (
      Math.abs(this.unitPx - unitBefore) > 1 &&
      Number.isFinite(u) &&
      u > 0 &&
      u < UNITS + 1
    )
      window.scrollTo(0, Math.round(this.top + u * this.unitPx))
    const next = chooseProfile(this.cssW, this.cssH)
    this.tracked = next.tracked
    if (this.data && next.profile !== before) {
      this.profile = next.profile
      this.bitmaps.forEach(b => b.close())
      this.bitmaps.clear()
      this.worker?.terminate()
      this.worker = null
      this.startWorker()
    }
    this.placeVideo()
    this.drawn = -1
    this.lastScroll = -1
    // Ask again for the frames around the reader: a new worker (or the same position) needs a fresh request.
    this.wanted = -1
  }

  private startWorker() {
    const pick = chooseProfile(this.cssW, this.cssH)
    this.profile = pick.profile
    this.tracked = pick.tracked
    this.placeVideo()
    const worker = new Worker(new URL('./loader.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (e: MessageEvent<FromWorker>) => this.onWorker(e.data)
    const focus = frame48(masterAt(this.scrollUnits()))
    const msg: ToWorker = {
      type: 'init',
      base: `${FILM_BASE}/${this.profile}`,
      count: LAST + 1,
      fetchers: 6,
      decoders: this.profile === 'w1920' ? 3 : 2,
      focus,
    }
    worker.postMessage(msg)
    this.worker = worker
    this.lastFocus = -1
  }

  private onWorker(m: FromWorker) {
    if (m.type === 'error') {
      this.errors++
      if (this.decoded === 0 && this.errors >= 4 && !this.destroyed) {
        this.destroy()
        this.onFail()
      }
      return
    }
    if (m.type !== 'frame') return
    this.decoded++
    if (this.destroyed) {
      m.bitmap.close()
      return
    }
    const old = this.bitmaps.get(m.index)
    if (old) old.close()
    this.bitmaps.set(m.index, m.bitmap)
    this.evict()
    if (
      m.index === this.wanted ||
      (this.drawn !== this.wanted &&
        Math.abs(m.index - this.wanted) < Math.abs(this.drawn - this.wanted))
    ) {
      this.draw(m.index)
    }
  }

  private evict() {
    const cap = CAP[this.profile]
    if (this.bitmaps.size <= cap) return
    const centre = this.wanted < 0 ? 0 : this.wanted
    const ranked = [...this.bitmaps.keys()].sort((a, b) => {
      const da =
        Math.abs(a - centre) * (Math.sign(a - centre) === this.dir ? 1 : 2.5)
      const db =
        Math.abs(b - centre) * (Math.sign(b - centre) === this.dir ? 1 : 2.5)
      return db - da
    })
    for (const i of ranked) {
      if (this.bitmaps.size <= cap) break
      if (i === this.drawn) continue
      this.bitmaps.get(i)?.close()
      this.bitmaps.delete(i)
    }
  }

  private scrollUnits(): number {
    return (window.scrollY - this.top) / this.unitPx
  }

  private tick = () => {
    if (!this.running) return
    const y = window.scrollY
    const u = (y - this.top) / this.unitPx
    this.lastU = u
    const t = masterAt(Math.min(u, UNITS))
    const index = frame48(t)
    const moved = index !== this.wanted
    if (moved) {
      if (this.wanted >= 0) {
        const d = index - this.wanted
        this.dir = d >= 0 ? 1 : -1
        this.velocity = this.velocity * 0.6 + Math.abs(d) * 0.4
        this.jump = Math.abs(d)
        this.jumpPx = y - this.movedY
      }
      this.wanted = index
      this.movedY = y
      this.request(index, y)
    } else {
      this.velocity *= 0.85
    }
    if (index !== this.drawn) {
      const best = this.bestAvailable(index)
      if (best >= 0 && best !== this.drawn) this.draw(best)
    }
    this.handover(index)
    this.updateTones(t)
    if (y !== this.lastScroll || moved) {
      this.lastScroll = y
      this.onFrame({ u, t, index, drawn: this.drawn })
    }
    // probe
    const p = this.probe
    p.ticks++
    if (moved) {
      p.moving++
      const off = this.drawn < 0 ? 99 : Math.abs(this.drawn - index)
      if (off === 0) p.exact++
      else if (off === 1) p.offBy1++
      p.maxOff = Math.max(p.maxOff, off)
      if (p.log.length < 4000)
        p.log.push([Math.round(performance.now()), index, this.drawn])
    }
    if (!p.firstExactAt && this.drawn === index && this.drawn >= 0)
      p.firstExactAt = performance.now()
  }

  private request(index: number, y: number) {
    if (!this.worker) return
    // Ahead of a fast scroll only the frames it will land on are worth fetching and decoding.
    const stride = Math.max(1, Math.min(6, Math.round(this.velocity * 0.75)))
    if (
      this.lastFocus < 0 ||
      Math.abs(index - this.lastFocus) >= 6 ||
      stride !== this.lastStride
    ) {
      this.lastFocus = index
      this.lastStride = stride
      this.worker.postMessage({
        type: 'focus',
        frame: index,
        dir: this.dir,
        stride,
      } satisfies ToWorker)
    }
    const ahead = Math.round(Math.min(96, Math.max(24, this.velocity * 10)))
    const list: number[] = []
    const push = (i: number) => {
      if (i >= 0 && i <= LAST && !this.bitmaps.has(i)) list.push(i)
    }
    push(index)
    // While the exact frame is still on its way, the nearest frames of the coarse layers stand in.
    if (this.bestDistance(index) > 4) {
      push(Math.round(index / 16) * 16)
      push(Math.round(index / 32) * 32)
    }
    // With smooth scrolling the glide's destination is known: the landing frame and two on the way come first.
    const target = scrollTarget()
    if (Math.abs(target - y) > 4) {
      for (const f of [1, 0.66, 0.33]) {
        const u = (y + (target - y) * f - this.top) / this.unitPx
        push(frame48(masterAt(Math.max(0, Math.min(u, UNITS)))))
      }
    }
    // Without it a mouse wheel moves in even notches of scroll, so the frames one, two and three notches on come
    // first (worked out through the pacing, which gives each notch a different number of frames).
    else if (this.jump > 2)
      for (let n = 1; n <= 3; n++) {
        const u = (y + this.jumpPx * n - this.top) / this.unitPx
        push(frame48(masterAt(Math.max(0, Math.min(u, UNITS)))))
      }
    for (let k = 1; k <= ahead; k++) {
      if (k % stride === 0 || k <= 2) push(index + this.dir * k)
      if (k <= 4) push(index - this.dir * k)
    }
    this.worker.postMessage({ type: 'decode', frames: list } satisfies ToWorker)
  }

  /** How far the nearest decoded frame is from `index` (Infinity when none is within reach). */
  private bestDistance(index: number): number {
    const best = this.bestAvailable(index)
    return best < 0 ? Infinity : Math.abs(best - index)
  }

  private bestAvailable(index: number): number {
    if (this.bitmaps.has(index)) return index
    for (let k = 1; k <= 96; k++) {
      const behind = index - this.dir * k
      const ahead = index + this.dir * k
      if (this.bitmaps.has(behind)) return behind
      if (this.bitmaps.has(ahead)) return ahead
    }
    return -1
  }

  private draw(index: number) {
    const bmp = this.bitmaps.get(index)
    if (!bmp) return
    const map = this.frameMap(index)
    const sw = this.cssW / map.scale
    const sh = this.cssH / map.scale
    this.ctx.drawImage(
      bmp,
      map.sx,
      map.sy,
      sw,
      sh,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    )
    this.drawn = index
    if (!this.hasFrame) {
      this.hasFrame = true
      this.stage.classList.add('has-frame')
    }
  }

  /** The frame on screen, for the probe and tests. */
  get drawnIndex(): number {
    return this.drawn
  }

  /** Line the loop video up with the canvas: same crop, same size. */
  private placeVideo() {
    const v = this.video
    const phone = this.profile === 'p544'
    const set = phone ? LOOP.phone : LOOP.wide
    if (v.dataset.set !== (phone ? 'phone' : 'wide')) {
      v.dataset.set = phone ? 'phone' : 'wide'
      v.innerHTML = ''
      const av1 = document.createElement('source')
      av1.src = set.av1
      av1.type = 'video/mp4; codecs="av01.0.08M.08"'
      const h264 = document.createElement('source')
      h264.src = set.h264
      h264.type = 'video/mp4'
      v.append(av1, h264)
      this.videoReady = false
      this.videoLoading = false
      if (this.videoShown) this.hideVideo()
    }
    if (this.tracked && this.data) {
      const scale = Math.max(this.cssW / 1920, this.cssH / 1080)
      const visible = this.cssW / scale
      const centre = this.data.crop_x[LAST] + this.data.crop_w / 2
      const sx = Math.max(0, Math.min(1920 - visible, centre - visible / 2))
      v.style.objectPosition = `${-sx * scale}px 50%`
    } else {
      v.style.objectPosition = '50% 50%'
    }
  }

  private onVideoData = () => {
    this.videoReady = true
  }

  private handover(index: number) {
    const v = this.video
    const u = this.scrollUnits()
    if (!this.videoLoading && u > UNITS - 4) {
      this.videoLoading = true
      v.preload = 'auto'
      v.load()
    }
    const atEnd = index >= LAST
    if (atEnd && !this.videoShown && this.videoReady && v.readyState >= 2) {
      this.videoShown = true
      v.currentTime = 0
      this.stage.classList.add('is-looping')
      if (!document.documentElement.classList.contains('still-film'))
        v.play().catch(() => undefined)
    } else if (!atEnd && this.videoShown) {
      this.hideVideo()
    }
  }

  private hideVideo() {
    const v = this.video
    this.videoShown = false
    this.stage.classList.remove('is-looping')
    v.pause()
    if (v.readyState >= 1) v.currentTime = 0
  }

  private updateTones(t: number) {
    const d = this.data
    if (!d) return
    const m = Math.max(0, Math.min(d.luma.wide.navL.length - 1, Math.round(t)))
    const tall = this.profile === 'p544' || this.tracked
    const pick = (cur: Tone, l: number): Tone =>
      cur === 'light' ? (l > 150 ? 'ink' : 'light') : l < 124 ? 'light' : 'ink'
    if (tall) {
      const n = d.luma.tall.nav[m]
      const c = d.luma.tall.corner[m]
      this.tones.left = pick(this.tones.left, n)
      this.tones.right = this.tones.left
      this.tones.cornerL = pick(this.tones.cornerL, c)
      this.tones.cornerR = this.tones.cornerL
    } else {
      this.tones.left = pick(this.tones.left, d.luma.wide.navL[m])
      this.tones.right = pick(this.tones.right, d.luma.wide.navR[m])
      this.tones.cornerL = pick(this.tones.cornerL, d.luma.wide.cornerL[m])
      this.tones.cornerR = pick(this.tones.cornerR, d.luma.wide.cornerR[m])
    }
  }
}
