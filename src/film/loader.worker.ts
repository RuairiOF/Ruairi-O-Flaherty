/// <reference lib="webworker" />
// Frame loader for the scroll film. Fetches frames in priority order (near and ahead of the reader first,
// then a sparse layer across the whole film, then every other frame, then the rest), keeps the compressed
// files, and decodes the frames the page asks for into ImageBitmaps off the main thread.

export type ToWorker =
  | {
      type: 'init'
      base: string
      count: number
      fetchers: number
      decoders: number
      focus: number
    }
  | { type: 'focus'; frame: number; dir: number }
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
let blobs: (Blob | null)[] = []
let state = new Uint8Array(0) // 0 pending, 1 fetching, 2 have, 3 failed
let inflight = 0
let loaded = 0
let wanted: number[] = []
let wantedSet = new Set<number>()
const decoding = new Set<number>()

const url = (i: number) => `${base}/${String(i).padStart(4, '0')}.avif`

function score(j: number): number {
  const d = j - focus
  const ahead = dir >= 0 ? d : -d
  if (ahead >= -24 && ahead <= 144) {
    let s = ahead >= 0 ? ahead : -ahead * 3
    if (j % 2 === 1) s += 16
    return s
  }
  const far = Math.abs(d)
  if (j % 16 === 0) return 1000 + far / 16
  if (j % 2 === 0) return 2000 + far / 4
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

function pump() {
  while (inflight < fetchers) {
    const j = next()
    if (j < 0) return
    state[j] = 1
    inflight++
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
    pump()
  } else if (m.type === 'decode') {
    wanted = m.frames.filter(
      i => i >= 0 && i < count && state[i] !== 3 && !decoding.has(i)
    )
    wantedSet = new Set(wanted)
    decodeMore()
  }
}
