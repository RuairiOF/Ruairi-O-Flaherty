// One animation clock for the whole site. Smooth scrolling runs first, then the reads of the page's layout, then
// the film, then everything drawn from the scroll position, so each frame reads the same, final scroll value and
// every read comes before the frame's first write (a read after a write makes the browser lay the page out twice).

type Tick = (time: number, dt: number) => void

interface Sub {
  fn: Tick
  order: number
}

const subs: Sub[] = []
let raf = 0
let last = 0

function loop(time: number) {
  raf = requestAnimationFrame(loop)
  const dt = last ? Math.min(100, time - last) : 16.7
  last = time
  // A copy, so a subscriber can unsubscribe itself (or another) during the frame.
  const list = subs.slice()
  for (let i = 0; i < list.length; i++) list[i].fn(time, dt)
}

/** Run `fn` every animation frame, in `order` (lower first). Returns the unsubscribe function. */
export function onTick(fn: Tick, order = 10): () => void {
  const sub = { fn, order }
  subs.push(sub)
  subs.sort((a, b) => a.order - b.order)
  if (!raf && typeof window !== 'undefined') {
    last = 0
    raf = requestAnimationFrame(loop)
  }
  return () => {
    const i = subs.indexOf(sub)
    if (i >= 0) subs.splice(i, 1)
    if (!subs.length && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}

/** Ticker orders, so the sequence inside a frame is explicit. */
export const ORDER = {
  scroll: 0,
  read: 5,
  film: 10,
  scene: 20,
  gl: 30,
  cursor: 40,
} as const
