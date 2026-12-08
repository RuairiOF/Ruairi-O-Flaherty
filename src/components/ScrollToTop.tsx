import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/** Scroll position per history entry, so Back and Forward land where you left. */
const positions = new Map<string, number>()

/** Routes are lazy, so the target height or element may not exist for a few frames. */
const SETTLE_MS = 1500

function jump(top: number) {
  const html = document.documentElement
  const previous = html.style.scrollBehavior
  // Instant, even when smooth scrolling is on globally.
  html.style.scrollBehavior = 'auto'
  window.scrollTo({ top, left: 0, behavior: 'auto' })
  html.style.scrollBehavior = previous
}

export function ScrollToTop() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const keyRef = useRef(location.key)

  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])

  // Remember where each history entry was scrolled to.
  useEffect(() => {
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        positions.set(keyRef.current, window.scrollY)
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  useLayoutEffect(() => {
    keyRef.current = location.key
    const id = location.hash ? decodeURIComponent(location.hash.slice(1)) : ''
    // A section link wins; otherwise Back/Forward returns to the saved spot.
    const saved = !id && navigationType === 'POP' ? positions.get(location.key) : undefined

    // A plain link to a new page starts at the top.
    if (!id && saved === undefined) {
      jump(0)
      return
    }

    // Back/Forward to a known position, or a link to a section: wait for the
    // lazy route to render enough of the page, then go there.
    let frame = 0
    const started = performance.now()
    const attempt = () => {
      const late = performance.now() - started > SETTLE_MS
      if (saved !== undefined) {
        const reachable = document.documentElement.scrollHeight - window.innerHeight
        if (reachable >= saved || late) {
          jump(Math.min(saved, Math.max(0, reachable)))
          return
        }
      } else {
        const target = document.getElementById(id)
        if (target) {
          const offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
          jump(target.getBoundingClientRect().top + window.scrollY - offset)
          return
        }
        if (late) return
      }
      frame = requestAnimationFrame(attempt)
    }
    if (saved === undefined) jump(0)
    attempt()
    return () => cancelAnimationFrame(frame)
  }, [location.key, location.hash, navigationType])

  return null
}
