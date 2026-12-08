import { useRef } from 'react'
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/motion'

interface CountUpProps {
  /** Final value */
  to: number
  from?: number
  /** Seconds */
  duration?: number
  className?: string
  prefix?: string
  suffix?: string
  decimals?: number
  /** Locale-format the number (thousands separators) */
  separator?: boolean
}

/** Shows the final figure; counts up to it only if it starts below the fold. */
export default function CountUp({
  to,
  from = 0,
  duration = 1.2,
  className = '',
  prefix = '',
  suffix = '',
  decimals = 0,
  separator = true,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null)

  const format = (value: number) => {
    const fixed = value.toFixed(decimals)
    if (!separator) return fixed
    return Number(fixed).toLocaleString('en-IE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  }

  useGSAP(
    () => {
      const el = ref.current
      if (!el || prefersReducedMotion()) return
      // Already on screen when the page opens: leave the real figure alone
      // rather than flashing a zero and counting.
      if (el.getBoundingClientRect().top < window.innerHeight) return
      // Further down: count up as it scrolls into view. It is off screen while
      // it is reset, so the zero is never seen.
      const state = { value: from }
      el.textContent = `${prefix}${format(from)}${suffix}`
      gsap.to(state, {
        value: to,
        duration,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 95%', once: true },
        onUpdate: () => {
          el.textContent = `${prefix}${format(state.value)}${suffix}`
        },
      })
    },
    { scope: ref },
  )

  return (
    <span ref={ref} className={className}>
      {prefix}
      {format(to)}
      {suffix}
    </span>
  )
}
