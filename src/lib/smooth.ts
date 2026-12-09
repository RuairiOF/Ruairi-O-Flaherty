// Smooth wheel scrolling. A mouse wheel moves the page in notches; Lenis turns each notch into a short glide, so
// the film on the homepage shows every frame in between instead of jumping. Touch and keyboard stay native.
// Reduced motion keeps the browser's own scrolling.

import Lenis from 'lenis'
import { ORDER, onTick } from './ticker'

let lenis: Lenis | null = null
let off: (() => void) | null = null
let stops = 0

export function smooth(): Lenis | null {
  return lenis
}

export function startSmooth(): void {
  if (lenis || typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  lenis = new Lenis({
    autoRaf: false,
    lerp: 0.115,
    smoothWheel: true,
    syncTouch: false,
    wheelMultiplier: 1,
    anchors: false,
    stopInertiaOnNavigate: true,
    // Anything that scrolls on its own (a menu, a lightbox) keeps native scrolling.
    prevent: node =>
      !!node.closest?.('[data-lenis-prevent], .menu, .lightbox'),
  })
  if (stops > 0) lenis.stop()
  off = onTick(time => lenis?.raf(time), ORDER.scroll)
}

export function stopSmooth(): void {
  off?.()
  off = null
  lenis?.destroy()
  lenis = null
}

/** Pause wheel scrolling (a menu or lightbox is open). Calls nest. */
export function holdScroll(): () => void {
  stops++
  lenis?.stop()
  let released = false
  return () => {
    if (released) return
    released = true
    stops = Math.max(0, stops - 1)
    if (stops === 0) lenis?.start()
  }
}

/** Where the scroll is heading: the end of the current glide, or the scroll position itself. */
export function scrollTarget(): number {
  if (typeof window === 'undefined') return 0
  return lenis ? lenis.targetScroll : window.scrollY
}

/** Stop any glide and sync to the page, after something else has scrolled it (a route change). */
export function resetSmooth(): void {
  lenis?.reset()
}
