import { type RefObject, useEffect } from 'react'
import { Water } from './water'

/** Ask the water under a point to ripple (used by the closing's own controls). */
export function rippleAt(
  from: Element,
  clientX: number,
  clientY: number,
  strength = 1
): void {
  from.dispatchEvent(
    new CustomEvent('water:drop', {
      bubbles: true,
      detail: { clientX, clientY, strength },
    })
  )
}

/**
 * Water on a closing loop. `canvas` sits over the picture; `root` is the area that takes the pointer;
 * `picture` returns what the water shows right now, or null while it should stay invisible.
 */
export function useWater(
  canvas: RefObject<HTMLCanvasElement>,
  root: RefObject<HTMLElement>,
  picture: () => HTMLVideoElement | HTMLImageElement | null,
  opts: { surface?: number; enabled?: boolean } = {}
): void {
  const enabled = opts.enabled ?? true
  useEffect(() => {
    const c = canvas.current
    const r = root.current
    if (!enabled || !c || !r || !Water.supported()) return
    let water: Water
    try {
      water = new Water({ canvas: c, picture, surface: opts.surface })
    } catch {
      c.style.display = 'none'
      return
    }
    const live = () => picture() !== null

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !live()) return
      water.move(e.clientX, e.clientY)
    }
    const onDown = (e: PointerEvent) => {
      if (!live()) return
      const b = c.getBoundingClientRect()
      water.drop(
        (e.clientX - b.left) / b.width,
        (e.clientY - b.top) / b.height,
        0.04,
        0.022
      )
    }
    const onTouch = (e: TouchEvent) => {
      if (!live()) return
      for (const t of Array.from(e.changedTouches))
        water.move(t.clientX, t.clientY, 1.3)
    }
    const onEnd = () => water.leave()
    const onDrop = (e: Event) => {
      const d = (
        e as CustomEvent<{ clientX: number; clientY: number; strength: number }>
      ).detail
      if (!d || !live()) return
      const b = c.getBoundingClientRect()
      water.drop(
        (d.clientX - b.left) / b.width,
        (d.clientY - b.top) / b.height,
        0.05,
        0.035 * d.strength
      )
    }
    r.addEventListener('pointermove', onMove, { passive: true })
    r.addEventListener('pointerdown', onDown, { passive: true })
    r.addEventListener('pointerleave', onEnd)
    r.addEventListener('touchstart', onTouch, { passive: true })
    r.addEventListener('touchmove', onTouch, { passive: true })
    r.addEventListener('touchend', onEnd)
    r.addEventListener('water:drop', onDrop)

    // The first time the water is properly in view, one drop lands near the light, so it reads as water.
    let invited = false
    let timer = 0
    const io = new IntersectionObserver(
      ([e]) => {
        if (invited || !e.isIntersecting) return
        invited = true
        io.disconnect()
        timer = window.setTimeout(() => {
          if (!live()) return
          water.drop(0.5, (opts.surface ?? 0.3) * 0.55, 0.07, 0.03)
        }, 700)
      },
      { threshold: 0.6 }
    )
    io.observe(r)

    return () => {
      io.disconnect()
      window.clearTimeout(timer)
      r.removeEventListener('pointermove', onMove)
      r.removeEventListener('pointerdown', onDown)
      r.removeEventListener('pointerleave', onEnd)
      r.removeEventListener('touchstart', onTouch)
      r.removeEventListener('touchmove', onTouch)
      r.removeEventListener('touchend', onEnd)
      r.removeEventListener('water:drop', onDrop)
      water.destroy()
    }
    // The picture getter reads refs, so it does not need to be a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])
}
