/// <reference lib="webworker" />
// Frame loader for the scroll film. Fetches frames in priority order (the frames right around the reader, a
// coarse layer across the whole film so a fast scroll always lands near a frame, the window ahead of the reader at
// the stride the scroll needs, finer layers, then the rest), keeps the compressed files, and decodes the frames the
// page asks for into ImageBitmaps off the main thread.

export type ToWorker =
  | {
      type: 'init'
      base: string
      count: number
      fetchers: number
      decoders: number
      focus: number
    }
  | { type: 'focus'; frame: number; dir: number; stride: number }
  | { type: 'decode'; frames: number[] }

export type FromWorker =
  | { type: 'frame'; index: number; bitmap: ImageBitmap }
  | { type: 'progress'; loaded: number }
  | { type: 'error'; index: number }

const ctx = self as unknown as DedicatedWorkerGlobalScope

let base = ''
let count = 0
let fetchers = 6
let decoders = 2
let focus = 0
let dir = 1
let stride = 1
let blobs: (Blob | null)[] = []
let state = new Uint8Array(0) // 0 pending, 1 fetching, 2 have, 3 failed
let inflight = 0
let coverInflight = 0
let loaded = 0
let wanted: number[] = []
let wantedSet = new Set<number>()
const decoding = new Set<number>()

const url = (i: number) => `${base}/${String(i).padStart(4, '0')}.avif`

function score(j: number): number {
  const d = j - focus
  const ahead = dir >= 0 ? d : -d
  const far = Math.abs(d)
  const odd = j % 2 === 1
  // 1. Right around the reader, every frame (every stride-th when the scroll is fast).
  if (ahead >= -8 && ahead <= 32) {
    let s = ahead >= 0 ? ahead : -ahead * 2
    if (stride > 2 && ((ahead % stride) + stride) % stride !== 0) s += 400
    return s
  }
  // 2. A coarse layer across the whole film, so a fast scroll always lands near a frame.
  if (j % 32 === 0) return 100 + far / 32
  // 3. The window ahead of the reader: even frames, the odd ones close behind them.
  if (ahead > 32 && ahead <= 144) {
    if (stride > 2 && ahead % stride !== 0) return 700 + ahead
    return 200 + ahead + (odd ? 40 : 0)
  }
  // 4. Finer layers, the frames just behind, then everything.
  if (j % 16 === 0) return 500 + far / 16
  if (ahead >= -24 && ahead < -8) return 600 - ahead * 3
  if (j % 8 === 0) return 900 + far / 8
  if (!odd) return 2000 + far / 4
  return 3000 + far / 4
}

function next(): number {
  let best = -1
  let bestScore = Infinity
  for (let j = 0; j < count; j++) {
    if (state[j] !== 0) continue
    const s = score(j)
    if (s < bestScore) {
      bestScore = s
      best = j
    }
  }
  return best
}

// Coverage: the nearest missing frame of the coarsest layer that still has gaps (every 32nd, 16th, then 8th
// frame), ahead of the reader before behind. Some downloads always go to it, so while the reader keeps moving
// the layer keeps filling in and a fast scroll lands near a frame anywhere in the film.
function nextCover(): number {
  for (const step of [32, 16, 8]) {
    let best = -1
    let bestD = Infinity
    for (let j = 0; j < count; j += step) {
      if (state[j] !== 0) continue
      const d = j - focus
      const cost = Math.abs(d) * (d * dir >= 0 ? 1 : 1.5)
      if (cost < bestD) {
        bestD = cost
        best = j
      }
    }
    if (best >= 0) return best
  }
  return -1
}

function pump() {
  while (inflight < fetchers) {
    // One download in six goes to coverage, two when the scroll is fast.
    const coverSlots = stride > 2 ? 2 : 1
    let cover = false
    let j = -1
    if (coverInflight < coverSlots) {
      j = nextCover()
      cover = j >= 0
    }
    if (j < 0) j = next()
    if (j < 0) return
    state[j] = 1
    inflight++
    if (cover) coverInflight++
    fetch(url(j))
      .then(r => {
        if (!r.ok) throw new Error(String(r.status))
        return r.blob()
      })
      .then(b => {
        blobs[j] = b
        state[j] = 2
        loaded++
        if (loaded % 24 === 0 || loaded === count)
          ctx.postMessage({ type: 'progress', loaded } satisfies FromWorker)
        if (wantedSet.has(j)) decodeMore()
      })
      .catch(() => {
        state[j] = 3
        ctx.postMessage({ type: 'error', index: j } satisfies FromWorker)
      })
      .finally(() => {
        inflight--
        if (cover) coverInflight--
        pump()
      })
  }
}

function decodeMore() {
  while (decoding.size < decoders) {
    const j = wanted.find(i => state[i] === 2 && !decoding.has(i))
    if (j === undefined) return
    wanted = wanted.filter(i => i !== j)
    wantedSet.delete(j)
    decoding.add(j)
    createImageBitmap(blobs[j] as Blob)
      .then(bitmap =>
        ctx.postMessage(
          { type: 'frame', index: j, bitmap } satisfies FromWorker,
          [bitmap]
        )
      )
      .catch(() => {
        state[j] = 3
        blobs[j] = null
        ctx.postMessage({ type: 'error', index: j } satisfies FromWorker)
      })
      .finally(() => {
        decoding.delete(j)
        decodeMore()
      })
  }
}

ctx.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data
  if (m.type === 'init') {
    base = m.base
    count = m.count
    fetchers = m.fetchers
    decoders = m.decoders
    focus = m.focus
    blobs = new Array(count).fill(null)
    state = new Uint8Array(count)
    pump()
  } else if (m.type === 'focus') {
    focus = m.frame
    dir = m.dir
    stride = m.stride
    pump()
  } else if (m.type === 'decode') {
    wanted = m.frames.filter(
      i => i >= 0 && i < count && state[i] !== 3 && !decoding.has(i)
    )
    wantedSet = new Set(wanted)
    decodeMore()
  }
}
