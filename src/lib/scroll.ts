// A deliberate, eased scroll that the reader can interrupt at any time (wheel, touch, keys).

import { smooth } from './smooth'

let active: (() => void) | null = null

export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

export function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function scrollToY(
  target: number,
  opts: { duration?: number; onDone?: () => void } = {}
): void {
  active?.()
  const start = window.scrollY
  const distance = target - start
  if (Math.abs(distance) < 2 || reducedMotion()) {
    window.scrollTo(0, target)
    smooth()?.reset()
    opts.onDone?.()
    return
  }
  const duration =
    opts.duration ?? Math.min(2600, Math.max(700, Math.abs(distance) * 0.12))

  // With smooth scrolling on, Lenis runs the glide, so a wheel turn takes over from it without a fight.
  const lenis = smooth()
  if (lenis) {
    lenis.scrollTo(target, {
      duration: duration / 1000,
      easing: easeInOut,
      force: true,
      onComplete: () => opts.onDone?.(),
    })
    return
  }

  const t0 = performance.now()
  let raf = 0
  const html = document.documentElement
  const prevBehaviour = html.style.scrollBehavior
  html.style.scrollBehavior = 'auto'
  const stop = () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('wheel', stop)
    window.removeEventListener('touchstart', stop)
    window.removeEventListener('keydown', stop)
    html.style.scrollBehavior = prevBehaviour
    if (active === stop) active = null
  }
  const tick = (now: number) => {
    const t = Math.min(1, (now - t0) / duration)
    window.scrollTo(0, Math.round(start + distance * easeInOut(t)))
    if (t < 1) raf = requestAnimationFrame(tick)
    else {
      stop()
      opts.onDone?.()
    }
  }
  window.addEventListener('wheel', stop, { passive: true })
  window.addEventListener('touchstart', stop, { passive: true })
  window.addEventListener('keydown', stop)
  active = stop
  raf = requestAnimationFrame(tick)
}
