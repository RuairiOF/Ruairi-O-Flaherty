// Navbar colour and backing. Ink on paper and bright water, light over the deep blue of the film and the art.
// Page regions register themselves; the film sets its own tone each frame from measured brightness.

import { useSyncExternalStore } from 'react'
import { ORDER, onTick } from './ticker'

export type Tone = 'ink' | 'light'
export interface NavState {
  left: Tone
  right: Tone
  /** Over the film each link can take its own colour, from the picture under that word. */
  links: Tone[] | null
  /** A backing: paper on ordinary pages once scrolled, deep water where the closing passes under the navbar. */
  solid: boolean
}

let state: NavState = { left: 'ink', right: 'ink', links: null, solid: false }
const listeners = new Set<() => void>()

/** The navbar colour in the first paint, before any region has measured itself. Same on server and client. */
export function setInitialTone(pathname: string): void {
  const light = pathname === '/' || pathname === ''
  state = {
    left: light ? 'light' : 'ink',
    right: light ? 'light' : 'ink',
    links: null,
    solid: false,
  }
}

const sameLinks = (a: Tone[] | null, b: Tone[] | null) =>
  a === b ||
  (!!a && !!b && a.length === b.length && a.every((t, i) => t === b[i]))

function publish(next: NavState) {
  if (
    next.left === state.left &&
    next.right === state.right &&
    next.solid === state.solid &&
    sameLinks(next.links, state.links)
  )
    return
  state = next
  listeners.forEach(l => l())
}

export function useNavState(): NavState {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state
  )
}

type Tones = { left: Tone; right: Tone; links?: Tone[]; solid?: boolean }
type RegionTone = Tone | Tones | (() => Tones | null)
type Region = { el: Element; tone: RegionTone; priority: number }
const regions = new Set<Region>()
let pending: (() => void) | null = null

/** Register an area that decides the navbar colour while it is under the navbar. Higher priority wins. */
export function addToneRegion(
  el: Element,
  tone: RegionTone,
  priority = 1
): () => void {
  const r = { el, tone, priority }
  regions.add(r)
  scheduleTone()
  return () => {
    regions.delete(r)
    scheduleTone()
  }
}

function update() {
  pending?.()
  pending = null
  const probe = 34
  let found: Tones | null = null
  let best = -Infinity
  for (const r of regions) {
    if (r.priority < best) continue
    const rect = r.el.getBoundingClientRect()
    if (rect.top <= probe && rect.bottom > probe) {
      const t =
        typeof r.tone === 'function'
          ? r.tone()
          : typeof r.tone === 'string'
            ? { left: r.tone, right: r.tone }
            : r.tone
      if (t) {
        found = t
        best = r.priority
      }
    }
  }
  if (found)
    publish({
      left: found.left,
      right: found.right,
      links: found.links ?? null,
      solid: found.solid ?? false,
    })
  else
    publish({
      left: 'ink',
      right: 'ink',
      links: null,
      solid: window.scrollY > 4,
    })
}

/** Work out the navbar colour on the next frame, in the ticker's read slot: before anything writes to the page,
 *  so measuring the regions never forces a second layout. */
export function scheduleTone(): void {
  if (typeof window === 'undefined' || pending) return
  pending = onTick(update, ORDER.read)
}

if (typeof window !== 'undefined') {
  window.addEventListener('scroll', scheduleTone, { passive: true })
  window.addEventListener('resize', scheduleTone)
}
