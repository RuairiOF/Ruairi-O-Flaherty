// Plot-in reveals: an element gets `is-in` once when it first comes into view.

import { useEffect, useRef } from 'react'

let io: IntersectionObserver | null = null

function observer(): IntersectionObserver {
  if (!io) {
    io = new IntersectionObserver(
      entries => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io!.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    )
  }
  return io
}

/** Reveal every `.reveal` element inside the returned ref when it scrolls into view. */
export function useReveals<T extends HTMLElement>(deps: unknown[] = []) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const els = root.querySelectorAll('.reveal:not(.is-in)')
    const o = observer()
    els.forEach(el => o.observe(el))
    return () => els.forEach(el => o.unobserve(el))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}
