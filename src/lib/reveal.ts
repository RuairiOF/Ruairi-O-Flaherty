import { useEffect, type RefObject } from 'react'

/**
 * Below-the-fold pieces marked `data-reveal` rise into place once, as they
 * come into view; pieces that arrive together follow each other closely.
 * Anything already on screen, and everything for readers who prefer less
 * motion, is simply shown.
 */
export function useReveal(root: RefObject<HTMLElement>, key?: unknown) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!('IntersectionObserver' in window)) return
    const vh = window.innerHeight
    const pending = Array.from(el.querySelectorAll<HTMLElement>('[data-reveal]')).filter(
      (item) => item.getBoundingClientRect().top > vh * 0.94,
    )
    if (!pending.length) return
    pending.forEach((item) => item.classList.add('is-pending'))
    const timers: number[] = []
    const io = new IntersectionObserver(
      (list) => {
        const arriving = list
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        arriving.forEach((t, i) => {
          io.unobserve(t)
          const delay = Math.min(i, 4) * 70
          if (delay) t.style.transitionDelay = `${delay}ms`
          t.classList.remove('is-pending')
          if (delay) timers.push(window.setTimeout(() => (t.style.transitionDelay = ''), delay + 700))
        })
      },
      { rootMargin: '0px 0px -7% 0px' },
    )
    pending.forEach((item) => io.observe(item))
    return () => {
      io.disconnect()
      timers.forEach((t) => window.clearTimeout(t))
      pending.forEach((item) => {
        item.classList.remove('is-pending')
        item.style.transitionDelay = ''
      })
    }
  }, [root, key])
}
