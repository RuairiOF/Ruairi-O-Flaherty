const BASE = import.meta.env.BASE_URL || '/'

/**
 * The film is stored at 48 frames a second: the 24 fps master plus one
 * interpolated frame between each pair, all upscaled to 1080p detail. The
 * timeline is written in 12 fps "ticks", so one tick is four stored frames.
 */
export type FilmProfile = 'desktop' | 'mobile'
export const FRAME_COUNT = 1229
export const FRAMES_PER_TICK = 4

export const frameUrl = (profile: FilmProfile, i: number) =>
  `${BASE}film/v3/${profile === 'desktop' ? 'd' : 'm'}/f${String(i).padStart(4, '0')}.avif`

/** WebP copies of the few frames shown as plain images, for browsers without AVIF. */
const FALLBACK_STILLS = new Set([0, 184, 280, 600, 928, 1200])
export const fallbackUrl = (profile: FilmProfile, i: number) =>
  profile === 'mobile'
    ? `${BASE}film/v3/fallback/m0000.webp`
    : `${BASE}film/v3/fallback/d${String(FALLBACK_STILLS.has(i) ? i : 0).padStart(4, '0')}.webp`

/** One still from the film at a timeline tick: AVIF with its WebP fallback. */
export function still(tick: number, profile: FilmProfile = 'desktop') {
  const i = Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(tick * FRAMES_PER_TICK)))
  return { avif: frameUrl(profile, i), webp: fallbackUrl(profile, i) }
}

interface StoreOptions {
  /** Parallel downloads. */
  fetchConcurrency?: number
  /** Parallel decodes (each runs off the main thread). */
  decodeConcurrency?: number
  /** Decoded frames kept in memory. */
  cacheSize?: number
  /** Decoded frames kept ready ahead of the reader. */
  ahead?: number
  /** Fetch the in-between frames as well as every other one. */
  fullRate?: boolean
  /** Called when a frame cannot be decoded (no AVIF support, say). */
  onDecodeError?: (i: number) => void
}

/** A sparse layer across the whole film, so a jump always has something near it. */
const SPARSE_STEP = 24
const BEHIND = 8

/**
 * Downloads the film's frames and keeps a window decoded around the reader,
 * so drawing a frame never waits on a decode.
 *
 * First a sparse layer across the whole film, then every other frame front
 * to back (the film scrubs at 24 fps early on), then the in-betweens for
 * 48 fps. Frames just ahead of the reader always jump the queue. Decoding uses createImageBitmap
 * (off the main thread); the least recently used bitmaps outside the
 * window are released.
 */
export class FrameStore {
  readonly fullRate: boolean
  loadedCount = 0
  /** Frames up to here are queued for download (the whole film). */
  horizon = 0

  private readonly blobs: (Blob | null)[]
  private readonly status: Uint8Array // 0 waiting, 1 fetching, 2 loaded, 3 failed
  private readonly bitmaps: (ImageBitmap | null)[]
  private readonly decoding: Uint8Array
  private readonly lastUse: Float64Array
  private queue: number[] = []
  private fetching = 0
  private decodingCount = 0
  private cached = 0
  private clock = 0
  private focusAt = 0
  private focusDir = 1
  private stopped = false
  /** Background downloads wait while the reader is past the film. */
  private paused = false
  private readonly tries: Uint8Array
  private readonly abort = new AbortController()
  private readonly fetchConcurrency: number
  private readonly decodeConcurrency: number
  private readonly cacheSize: number
  private readonly ahead: number
  private readonly onDecodeError?: (i: number) => void

  constructor(
    private readonly url: (i: number) => string,
    readonly count: number,
    private readonly onFrame: (i: number) => void,
    opts: StoreOptions = {},
  ) {
    this.fetchConcurrency = opts.fetchConcurrency ?? 8
    this.decodeConcurrency = opts.decodeConcurrency ?? 3
    this.cacheSize = opts.cacheSize ?? 48
    this.ahead = opts.ahead ?? 32
    this.fullRate = opts.fullRate ?? true
    this.onDecodeError = opts.onDecodeError
    this.blobs = new Array(count).fill(null)
    this.bitmaps = new Array(count).fill(null)
    this.status = new Uint8Array(count)
    this.tries = new Uint8Array(count)
    this.decoding = new Uint8Array(count)
    this.lastUse = new Float64Array(count)
  }

  start() {
    const order = [0]
    for (let i = SPARSE_STEP; i < this.count; i += SPARSE_STEP) order.push(i)
    for (let i = 2; i < this.count; i += 2) order.push(i)
    if (this.fullRate) for (let i = 1; i < this.count; i += 2) order.push(i)
    this.queue = order
    this.horizon = this.count - 1
    this.pumpFetch()
  }

  stop() {
    this.stopped = true
    this.abort.abort()
    this.queue = []
    for (let i = 0; i < this.count; i++) {
      this.bitmaps[i]?.close()
      this.bitmaps[i] = null
    }
    this.retired.forEach((b) => b.close())
    this.retired = []
  }

  /** Share of the frames queued so far that have settled (arrived, or given up on). */
  bufferedShare(): number {
    let want = 0
    let have = 0
    for (let i = 0; i <= Math.min(this.horizon, this.count - 1); i++) {
      if (!this.wanted(i)) continue
      want++
      if (this.status[i] >= 2) have++
    }
    return want ? have / want : 1
  }

  /** Hold background downloads (the reader has moved on below the film). */
  setPaused(paused: boolean) {
    if (paused === this.paused) return
    this.paused = paused
    if (!paused) this.pumpFetch()
  }

  /** The reader is at frame i, moving in direction dir. */
  focus(i: number, dir: number) {
    const c = this.clamp(i)
    if (dir) this.focusDir = dir > 0 ? 1 : -1
    this.focusAt = c
    const urgent: number[] = []
    for (let d = 0; d <= 96; d++) {
      const j = c + d * this.focusDir
      if (this.wanted(j) && this.status[j] === 0) urgent.push(j)
    }
    for (let d = 1; d <= 16; d++) {
      const j = c - d * this.focusDir
      if (this.wanted(j) && this.status[j] === 0) urgent.push(j)
    }
    if (urgent.length) {
      const set = new Set(urgent)
      this.queue = [...urgent, ...this.queue.filter((j) => !set.has(j))]
    }
    this.pumpFetch()
    this.pumpDecode()
  }

  /** The decoded frame closest to i (the exact one when it is ready), or -1. */
  nearest(i: number, maxDist = 96): number {
    const c = this.clamp(i)
    if (this.bitmaps[c]) return c
    for (let d = 1; d <= maxDist; d++) {
      const behind = c - d * this.focusDir
      if (behind >= 0 && behind < this.count && this.bitmaps[behind]) return behind
      const ahead = c + d * this.focusDir
      if (ahead >= 0 && ahead < this.count && this.bitmaps[ahead]) return ahead
    }
    return -1
  }

  bitmap(i: number): ImageBitmap | null {
    const b = this.bitmaps[i]
    if (b) this.lastUse[i] = ++this.clock
    return b
  }

  private clamp(i: number) {
    return Math.max(0, Math.min(this.count - 1, Math.round(i)))
  }

  private wanted(j: number) {
    return j >= 0 && j < this.count && (this.fullRate || j % 2 === 0)
  }

  private pumpFetch() {
    while (!this.stopped && !this.paused && this.fetching < this.fetchConcurrency && this.queue.length) {
      const i = this.queue.shift() as number
      if (this.status[i] !== 0 || !this.wanted(i)) continue
      this.status[i] = 1
      this.fetching++
      fetch(this.url(i), { signal: this.abort.signal })
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((blob) => {
          if (this.stopped) return
          this.blobs[i] = blob
          this.status[i] = 2
          this.loadedCount++
          this.onFrame(i)
          this.pumpDecode()
        })
        .catch(() => {
          if (this.stopped) return
          // a dropped connection should not leave a hole in the film: try twice more
          if (++this.tries[i] < 3) {
            this.status[i] = 0
            window.setTimeout(() => {
              if (this.stopped || this.status[i] !== 0) return
              this.queue.push(i)
              this.pumpFetch()
            }, 1200 * this.tries[i])
          } else {
            this.status[i] = 3
            this.onFrame(i)
          }
        })
        .finally(() => {
          this.fetching--
          this.pumpFetch()
        })
    }
  }

  private decodable(j: number) {
    return j >= 0 && j < this.count && this.status[j] === 2 && !this.bitmaps[j] && !this.decoding[j]
  }

  private nextToDecode(): number {
    const c = this.focusAt
    const dir = this.focusDir
    for (let d = 0; d <= this.ahead; d++) {
      const a = c + d * dir
      if (this.decodable(a)) return a
      if (d > 0 && d <= BEHIND) {
        const b = c - d * dir
        if (this.decodable(b)) return b
      }
    }
    return -1
  }

  private pumpDecode() {
    while (!this.stopped && this.decodingCount < this.decodeConcurrency) {
      const j = this.nextToDecode()
      if (j < 0) return
      this.decoding[j] = 1
      this.decodingCount++
      createImageBitmap(this.blobs[j] as Blob)
        .then((bmp) => {
          if (this.stopped) {
            bmp.close()
            return
          }
          this.bitmaps[j] = bmp
          this.lastUse[j] = ++this.clock
          this.cached++
          this.evict()
          this.onFrame(j)
        })
        .catch(() => {
          // keep the blob but stop retrying this frame
          this.status[j] = 3
          this.onDecodeError?.(j)
        })
        .finally(() => {
          this.decoding[j] = 0
          this.decodingCount--
          this.pumpDecode()
        })
    }
  }

  private evict() {
    while (this.cached > this.cacheSize) {
      let worst = -1
      let worstUse = Infinity
      for (let k = 0; k < this.count; k++) {
        const b = this.bitmaps[k]
        if (!b || Math.abs(k - this.focusAt) <= BEHIND + 2) continue
        if (this.lastUse[k] < worstUse) {
          worst = k
          worstUse = this.lastUse[k]
        }
      }
      if (worst < 0) return
      const old = this.bitmaps[worst]
      if (old) this.closeLater(old)
      this.bitmaps[worst] = null
      this.cached--
    }
  }

  /** Releasing a decoded frame takes a few ms; do it between scroll frames, not during one. */
  private retired: ImageBitmap[] = []
  private retireTimer = 0
  private closeLater(bmp: ImageBitmap) {
    this.retired.push(bmp)
    if (this.retireTimer) return
    type Idle = (cb: (d: { timeRemaining: () => number }) => void, o?: { timeout: number }) => number
    const idle = (window as Window & { requestIdleCallback?: Idle }).requestIdleCallback
    const drain = (d?: { timeRemaining: () => number }) => {
      this.retireTimer = 0
      // in idle time, close as many as fit; otherwise a few at a time
      let n = 0
      while (this.retired.length && (d ? d.timeRemaining() > 2 || n === 0 : n < 4)) {
        this.retired.shift()?.close()
        n++
      }
      if (this.retired.length) schedule()
    }
    const schedule = () => {
      this.retireTimer = idle ? idle(drain, { timeout: 500 }) : window.setTimeout(() => drain(), 60)
    }
    schedule()
  }
}
