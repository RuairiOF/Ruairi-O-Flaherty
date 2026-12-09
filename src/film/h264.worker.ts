/// <reference lib="webworker" />
// Film loader on WebCodecs. The film is H.264 in closed groups of `gop` frames, one file per group
// (tools/film/encode_film.py). The worker fetches the groups in the order the reader will reach them, keeps the
// compressed bytes, and decodes the groups that cover the window of frames the page asks for, in hardware, into
// ImageBitmaps. A group starts decoding as soon as its first bytes arrive, so its first frames show before the
// whole file is in.
//
// On a connection slower than the reader, each group gets what can arrive before the reader has gone through it:
// the whole group, or its key frame alone (a range request for the first fifth of the file), so the picture stays
// within half a group of the right frame. When the reader goes through a group is worked out in scroll distance
// through the film's pacing (a held frame lasts a stretch of scroll, a fast move little). Where the reader comes to
// rest, the whole group comes first, so the picture settles on the exact frame. A download cut short keeps what it
// has and later resumes from there.

import film from '../content/film-h264.json'
import timeline from '../content/film-timeline.json'

type Profile = 'w1920' | 'w1280' | 'p544'

export type ToH264 =
  | { type: 'init'; profile: Profile; focus: number }
  /** The reader's frame and direction; where it is and how fast it scrolls, in screen heights from the top of the
   *  film and screen heights a second (0 at rest); the frame the current glide ends on, and whether that end has
   *  stopped moving (no new wheel input); the window of frames the page wants held. */
  | {
      type: 'focus'
      frame: number
      dir: number
      u: number
      speed: number
      target: number
      settled: boolean
      lo: number
      hi: number
    }
  /** Frames the page has let go of. */
  | { type: 'drop'; frames: number[] }

export type FromH264 =
  | { type: 'ready'; hardware: boolean; gop: number; cover: number }
  | { type: 'unsupported'; reason: string }
  | { type: 'frame'; index: number; bitmap: ImageBitmap }
  | { type: 'error'; index: number }

interface Sample {
  size: number
  frame: number
  key: boolean
  offset: number
}

interface Chunk {
  /** Bytes in the file, and bytes up to the end of its key frame. */
  size: number
  key: number
  buf: Uint8Array | null
  /** Bytes in, contiguous from the start of the file. */
  got: number
  samples: Sample[] | null
  loading: boolean
  /** Where the download under way stops: the end of the key frame, or the end of the file. */
  until: number
  abort: AbortController | null
  failedAt: number
  /** Decodes of this group that failed on the decoder's side (a damaged file is left alone after two). */
  bad: number
  waiters: (() => void)[]
  decoding: boolean
}

interface Dec {
  decoder: VideoDecoder
  busy: boolean
}

interface Job {
  k: number
  /** Samples to decode, in decode order from the key frame. */
  upto: number
}

const ctx = self as unknown as DedicatedWorkerGlobalScope
const G = film.gop
const N = film.frames
const MAX_FETCHES = 2
const DECODERS = 2
/** Key frames within this many groups of the reader are kept, so a reader outrunning the connection always has a
 *  picture from its own group. */
const COVER = 2
/** Seconds a request takes before its first byte, on top of the transfer. */
const LATENCY = 0.06
/** How long the glide's end must hold still before the group it lands in may stop other downloads: longer than a
 *  pause between wheel notches, which would otherwise stop and restart downloads on every notch. */
const REST_MS = 300
/** A whole group is fetched for a moving reader only if it can be in within this share of the time before the
 *  reader has gone through it: the reader's speed changes with every notch, and a group the reader passes before
 *  its download ends is a download wasted. */
const SPARE = 0.6

/** Scroll position, in screen heights from the top of the film, where each frame first shows (frame48 rounds the
 *  master frame, so frame j shows from master frame (j - 0.5) / 2). The last entry, past the last frame, is never
 *  reached: the reader stays on the last frame. */
const U = (() => {
  const pts = timeline.points as [number, number][]
  const out = new Float64Array(N + 1)
  let i = 0
  for (let j = 0; j < N; j++) {
    const m = (j - 0.5) / 2
    while (i < pts.length - 2 && pts[i + 1][1] < m) i++
    const [u0, f0] = pts[i]
    const [u1, f1] = pts[i + 1]
    out[j] = m <= f0 || f1 === f0 ? u0 : u0 + ((m - f0) / (f1 - f0)) * (u1 - u0)
  }
  out[N] = Infinity
  return out
})()

let base = ''
let chunks: Chunk[] = []
let config: VideoDecoderConfig | null = null
const decs: Dec[] = []
let focus = 0
let dir = 1
/** The reader's scroll position and speed, in screen heights and screen heights a second. */
let u = 0
let speed = 0
let target = 0
let settled = true
/** When the glide's end last came to a stop. */
let settledAt = 0
let lo = 0
let hi = -1
/** Only every stride-th frame is made into a picture: 1, or a power of two when the film runs past the reader
 *  faster than it can be seen (see strideFor). */
let stride = 1
let fetching = 0
let decodedAny = false
let failed = false
/** Pictures made from decoded frames, and failures before the first one (an engine that cannot make them). */
let madeAny = false
let makeFailures = 0
/** Frames the page holds, or that are on their way to it. */
const held = new Set<number>()

// Throughput in bytes a second, measured while anything downloads (0 until the first measurement).
let bw = 0
let meterBytes = 0
let meterMs = 0
let meterAt = 0

const post = (m: FromH264, transfer: Transferable[] = []) =>
  ctx.postMessage(m, transfer)

function fromBase64(s: string): Uint8Array {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function meter(bytes: number) {
  const now = performance.now()
  // The first read of a request also carries the wait for the server, which is not throughput.
  if (meterAt) {
    meterMs += now - meterAt
    meterBytes += bytes
  }
  meterAt = now
  if (meterMs >= 250) {
    const rate = (meterBytes / meterMs) * 1000
    bw = bw ? bw * 0.6 + rate * 0.4 : rate
    meterBytes = 0
    meterMs = 0
  }
}

function parseHeader(c: Chunk) {
  if (c.samples || !c.buf || c.got < 6) return
  const v = new DataView(c.buf.buffer, c.buf.byteOffset, c.got)
  if (v.getUint32(0, false) !== 0x464c4d31) throw new Error('bad chunk') // 'FLM1'
  const n = v.getUint16(4, true)
  if (c.got < 6 + n * 7) return
  const samples: Sample[] = []
  let offset = 6 + n * 7
  for (let i = 0; i < n; i++) {
    const at = 6 + i * 7
    const size = v.getUint32(at, true)
    samples.push({
      size,
      frame: v.getUint16(at + 4, true),
      key: v.getUint8(at + 6) === 1,
      offset,
    })
    offset += size
  }
  c.samples = samples
}

function wake(c: Chunk) {
  const w = c.waiters
  c.waiters = []
  w.forEach(f => f())
}

const waitFor = (c: Chunk) =>
  new Promise<void>(resolve => {
    c.waiters.push(resolve)
  })

const chunkOf = (j: number) =>
  Math.max(0, Math.min(chunks.length - 1, Math.floor(j / G)))
const complete = (c: Chunk) => c.got >= c.size
const available = (c: Chunk) =>
  !c.loading && !complete(c) && performance.now() - c.failedAt > 2000
/** Groups from the reader's in its direction of travel: positive ahead, negative behind. */
const ahead = (k: number) =>
  dir >= 0 ? k - chunkOf(focus) : chunkOf(focus) - k

// ---- fetching ----------------------------------------------------------------------------------------------

/** Seconds until the reader has gone through group k, scrolling on at its present speed. */
function leaves(k: number): number {
  if (!speed) return Infinity
  const a = k * G
  const b = Math.min(N - 1, a + G - 1)
  const du = dir >= 0 ? U[b + 1] - u : u - U[a]
  return Math.max(0, du) / speed
}

/** Groups from the reader's onwards in its direction of travel, then the ones behind it, nearest first. */
function order(): number[] {
  const rc = chunkOf(focus)
  const step = dir >= 0 ? 1 : -1
  const out: number[] = []
  for (let k = rc; k >= 0 && k < chunks.length; k += step) out.push(k)
  for (let k = rc - step; k >= 0 && k < chunks.length; k -= step) out.push(k)
  return out
}

function plan(): { k: number; keyOnly: boolean } | null {
  const rate = bw || 6e6
  let pending = 0
  for (const c of chunks) if (c.loading) pending += c.until - c.got
  // At rest, or at the end of a glide that no new input has moved on for a while: the group it lands in, whole.
  if (resting()) {
    const kt = chunkOf(target)
    if (available(chunks[kt])) return { k: kt, keyOnly: false }
  }
  for (const k of order()) {
    const c = chunks[k]
    if (!available(c)) continue
    if (!speed) return { k, keyOnly: false }
    // Groups behind a moving reader wait until it stops.
    if (ahead(k) < 0) break
    // The whole group if it can be in well before the reader has gone through it, else its key frame if that can.
    const time = leaves(k)
    if ((pending + c.size - c.got) / rate + LATENCY < time * SPARE)
      return { k, keyOnly: false }
    if (c.got < c.key && (pending + c.key - c.got) / rate + LATENCY < time)
      return { k, keyOnly: true }
  }
  return null
}

/** At rest, or the glide's end has held still for longer than a pause between notches. */
function resting(): boolean {
  return !speed || (settled && performance.now() - settledAt > REST_MS)
}

/** The groups a download is never stopped for, and that can stop others: the reader's, and where it rests. */
function vital(k: number): boolean {
  return k === chunkOf(focus) || (resting() && k === chunkOf(target))
}

/** Whether the download of group v stops for a download of group `next`. One that has become useless stops on its
 *  own account: its group is behind a reader moving away from it. Otherwise only a vital group stops one, and only
 *  one at least two groups from both the reader and where it lands (a key frame alone, which is small, three).
 *  Stopping a download that is still wanted throws away what is in flight: on a connection slower than the reader,
 *  downloads near it stopped one another until none finished. */
function givesWay(v: number, next: number): boolean {
  if (vital(v)) return false
  const near = Math.min(
    Math.abs(v - chunkOf(focus)),
    Math.abs(v - chunkOf(target))
  )
  if (near <= 1) return false
  if (speed && ahead(v) < 0) return true
  if (!vital(next)) return false
  const c = chunks[v]
  return c.until < c.size ? near > 2 : true
}

/** How much a group is worth fetching now, in the order of `order()`: higher first. */
function worth(k: number): number {
  const a = ahead(k)
  return a < 0 ? -1000 + a : -a
}

async function load(k: number, keyOnly: boolean) {
  const c = chunks[k]
  const ctrl = new AbortController()
  c.loading = true
  c.abort = ctrl
  c.until = keyOnly ? Math.max(c.key, c.got) : c.size
  if (!c.buf) c.buf = new Uint8Array(c.size)
  try {
    const headers: Record<string, string> = {}
    if (c.got > 0 || c.until < c.size)
      headers.Range = `bytes=${c.got}-${c.until - 1}`
    const r = await fetch(`${base}/${String(k).padStart(3, '0')}.bin`, {
      signal: ctrl.signal,
      headers,
    })
    if (!r.ok || !r.body) throw new Error(String(r.status))
    // A server that ignores the range sends the whole file from the start (the same bytes again).
    if (r.status === 200) {
      c.got = 0
      c.until = c.size
    }
    const reader = r.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      meter(value.length)
      if (c.got + value.length > c.size) throw new Error('chunk too long')
      c.buf.set(value, c.got)
      c.got += value.length
      parseHeader(c)
      wake(c)
      schedule()
    }
    if (c.got < c.until) throw new Error('chunk too short')
  } catch {
    // A download stopped on purpose keeps what it has; any other failure is tried again later.
    if (!ctrl.signal.aborted) {
      c.failedAt = performance.now()
      post({ type: 'error', index: k * G })
    }
  } finally {
    c.loading = false
    c.abort = null
    meterAt = 0
    wake(c)
  }
}

function pump() {
  let next = plan()
  // With every download slot busy, the least useful download that gives way (see givesWay) stops for this one.
  if (next && fetching >= MAX_FETCHES) {
    const nk = next.k
    let victim = -1
    chunks.forEach((c, k) => {
      if (
        c.loading &&
        c.abort &&
        givesWay(k, nk) &&
        (victim < 0 || worth(k) < worth(victim))
      )
        victim = k
    })
    if (victim >= 0) chunks[victim].abort?.abort()
  }
  while (fetching < MAX_FETCHES && next) {
    const { k, keyOnly } = next
    fetching++
    void load(k, keyOnly).finally(() => {
      fetching--
      pump()
      schedule()
    })
    next = plan()
  }
}

// ---- decoding ----------------------------------------------------------------------------------------------

/** Frames a second the film runs under the reader: its scroll speed through the pacing at its frame. */
function filmSpeed(): number {
  if (!speed) return 0
  const a = Math.max(0, focus - 16)
  const b = Math.min(N - 1, focus + 16)
  const du = (U[b] - U[a]) / Math.max(1, b - a)
  return du > 0 ? speed / du : Infinity
}

/** Past 8 frames a screen refresh (480 a second, a chapter jump's glide), most frames go by unseen, and making a
 *  picture of each would keep the graphics chip busy for nothing: only every 2nd, 4th, 8th or 16th is made. Powers
 *  of two, so a faster stride keeps a subset of a slower one's frames. */
function strideFor(v: number): number {
  let s = 1
  while (s < 16 && v >= 480 * s) s *= 2
  return s
}

function wanted(j: number): boolean {
  if (held.has(j)) return false
  if (j >= lo && j <= hi)
    return (
      stride === 1 ||
      j % stride === 0 ||
      // Every frame where the glide lands, so it lands exact.
      ((settled || !speed) && chunkOf(j) === chunkOf(target))
    )
  return j % G === 0 && Math.abs(j - focus) <= COVER * G
}

/** A group ahead of the reader is decoded once it fits in the window whole, so each group is decoded once as the
 *  reader moves through it (the window ahead is a group and a margin long). The reader's own group, and groups it
 *  has passed, go at once. */
function fits(k: number): boolean {
  const a = k * G
  const b = Math.min(N - 1, a + G - 1)
  return dir >= 0 ? a <= focus || b <= hi : b >= focus || a >= lo
}

/** What group k can decode with the bytes it has or has coming, if that gives a frame the page wants. */
function jobFor(k: number): Job | null {
  const c = chunks[k]
  if (c.decoding || !c.samples || c.bad >= 2) return null
  const s = c.samples
  // A decoder waits for bytes still coming only on the reader's own group, or for a download about to finish:
  // waiting on a slow one would keep it from key frames the reader needs sooner.
  const soon =
    c.loading &&
    (k === chunkOf(focus) || (c.until - c.got) / (bw || 6e6) < 0.12)
  const reach = soon ? c.until : c.got
  let upto = 0
  while (upto < s.length && s[upto].offset + s[upto].size <= reach) upto++
  // A group ahead that does not yet fit the window, or whose bytes are not all in or about to be, gives its key
  // frame alone (decoding part of a group now and the rest later would decode the first part twice).
  if (upto > 1 && (!fits(k) || upto < s.length)) upto = 1
  for (let i = 0; i < upto; i++)
    if (wanted(k * G + s[i].frame)) return { k, upto }
  return null
}

function nextDecode(): Job | null {
  let best: Job | null = null
  let bestCost = Infinity
  const k0 = chunkOf(Math.min(lo, focus - COVER * G))
  const k1 = chunkOf(Math.max(hi, focus + COVER * G))
  for (let k = k0; k <= k1; k++) {
    const job = jobFor(k)
    if (!job) continue
    const d = ahead(k)
    const cost = (d >= 0 ? d : 1.5 - d * 3) + (job.upto === 1 ? 0.5 : 0)
    if (cost < bestCost) {
      bestCost = cost
      best = job
    }
  }
  return best
}

function schedule() {
  if (failed || !config) return
  for (const d of decs) {
    if (d.busy) continue
    const job = nextDecode()
    if (!job) return
    void run(d, job)
  }
}

async function run(d: Dec, { k, upto }: Job) {
  const c = chunks[k]
  const samples = c.samples!.slice(0, upto)
  d.busy = true
  c.decoding = true
  let starved = false
  try {
    if (d.decoder.state !== 'configured') d.decoder.configure(config!)
    for (const s of samples) {
      while (c.got < s.offset + s.size) {
        if (!c.loading || c.until < s.offset + s.size) {
          starved = true
          throw new Error('bytes not coming')
        }
        await waitFor(c)
      }
      // Keep the decoder's queue short so a group that is no longer wanted can be left quickly.
      while (d.decoder.decodeQueueSize > 8)
        await new Promise(r => setTimeout(r, 4))
      d.decoder.decode(
        new EncodedVideoChunk({
          type: s.key ? 'key' : 'delta',
          timestamp: (k * G + s.frame) * 1000,
          data: c.buf!.subarray(s.offset, s.offset + s.size),
        })
      )
    }
    await d.decoder.flush()
  } catch {
    // A download stopped part way, or a decoder fault: what is missing is asked for again on the next schedule.
    if (!starved) c.bad++
    if (d.decoder.state === 'closed') replace(d)
    else if (d.decoder.state === 'configured') d.decoder.reset()
  } finally {
    c.decoding = false
    d.busy = false
    schedule()
  }
}

function onFrame(frame: VideoFrame) {
  const j = Math.round(frame.timestamp / 1000)
  decodedAny = true
  if (!wanted(j)) {
    frame.close()
    return
  }
  held.add(j)
  createImageBitmap(frame)
    .then(bitmap => {
      madeAny = true
      post({ type: 'frame', index: j, bitmap }, [bitmap])
    })
    .catch(() => {
      held.delete(j)
      // An engine that decodes but cannot turn the frames into pictures: the AVIF frames instead.
      if (!madeAny && ++makeFailures >= 3 && !failed) {
        failed = true
        post({
          type: 'unsupported',
          reason: 'createImageBitmap(VideoFrame) failed',
        })
      } else post({ type: 'error', index: j })
    })
    .finally(() => frame.close())
}

function makeDecoder(): Dec {
  return {
    decoder: new VideoDecoder({
      output: onFrame,
      error: () => {
        if (!decodedAny) {
          failed = true
          post({ type: 'unsupported', reason: 'decode error' })
        }
      },
    }),
    busy: false,
  }
}

function replace(d: Dec) {
  const i = decs.indexOf(d)
  if (i >= 0) decs[i] = makeDecoder()
}

async function init(p: Profile, f: number) {
  focus = target = f
  const info = film.profiles[p]
  if (!info || typeof VideoDecoder === 'undefined') {
    post({ type: 'unsupported', reason: 'no VideoDecoder' })
    return
  }
  base = `${film.base}/${p}`
  const cfg: VideoDecoderConfig = {
    codec: info.codec,
    codedWidth: info.width,
    codedHeight: info.height,
    description: fromBase64(info.description),
    optimizeForLatency: true,
  }
  try {
    const hw = await VideoDecoder.isConfigSupported({
      ...cfg,
      hardwareAcceleration: 'prefer-hardware',
    })
    const any = hw.supported ? hw : await VideoDecoder.isConfigSupported(cfg)
    if (!any.supported) {
      post({ type: 'unsupported', reason: `${info.codec} not supported` })
      return
    }
    config = cfg
    post({ type: 'ready', hardware: !!hw.supported, gop: G, cover: COVER })
  } catch (e) {
    post({ type: 'unsupported', reason: String(e) })
    return
  }
  chunks = info.chunks.map((size, k) => ({
    size,
    key: info.keys[k],
    buf: null,
    got: 0,
    samples: null,
    loading: false,
    until: 0,
    abort: null,
    failedAt: -1e9,
    bad: 0,
    waiters: [],
    decoding: false,
  }))
  for (let i = 0; i < DECODERS; i++) decs.push(makeDecoder())
  pump()
  schedule()
}

ctx.onmessage = (e: MessageEvent<ToH264>) => {
  const m = e.data
  if (m.type === 'init') void init(m.profile, m.focus)
  else if (m.type === 'focus') {
    focus = m.frame
    dir = m.dir
    u = m.u
    speed = m.speed
    target = Math.max(0, Math.min(N - 1, m.target))
    if (m.settled && !settled) {
      settledAt = performance.now()
      // Look again once the glide's end has held still long enough to count as rest.
      setTimeout(() => chunks.length && pump(), REST_MS + 20)
    }
    settled = m.settled
    lo = Math.max(0, m.lo)
    hi = Math.min(N - 1, m.hi)
    stride = strideFor(filmSpeed())
    if (!chunks.length) return
    pump()
    schedule()
  } else if (m.type === 'drop') {
    for (const j of m.frames) held.delete(j)
    schedule()
  }
}
