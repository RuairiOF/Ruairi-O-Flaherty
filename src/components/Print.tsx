import {
  type CSSProperties,
  type ElementType,
  useEffect,
  useRef,
  useState,
} from 'react'
import type { Art } from '../content/types'
import { artGround } from '../content/art'
import { Img } from './Img'
import { getPrinter, rgb } from '../gl/printer'
import { Wake, type Waves } from '../gl/waves'
import { ORDER, onTick } from '../lib/ticker'

type State = 'idle' | 'developing' | 'done' | 'rinse'

interface PrintProps {
  art: Art
  sizes: string
  className?: string
  eager?: boolean
  /** Decorative where the same picture is described nearby. */
  decorative?: boolean
  /** paper: the blue blooms into blank paper, shadows first. ground: the whites clear out of the print's own
   *  ground colour, lights first (for prints that sit on blue). */
  develop?: 'paper' | 'ground'
  /** Develop as soon as it is on screen at load (a page's main picture), quicker. */
  hero?: boolean
  /** Name for a shared-element page transition (lib/morph.ts). */
  transitionName?: string
  /** Can be named for a shared-element transition when clicked (lib/morph.ts). */
  morph?: boolean
  as?: ElementType
}

const PAPER: [number, number, number] = rgb('#f4f3ef')
/** Prints already developed in this visit: a print is only developed once, wherever it turns up again. */
const developedOnce = new Set<string>()
const fine = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** A cyanotype from the art kit, printed like one: it develops the first time it is seen and ripples like a print
 *  in the rinse tray under the cursor. Without WebGL 2, or with reduced motion, it simply appears. */
export function Print({
  art,
  sizes,
  className = '',
  eager = false,
  decorative = false,
  develop = 'paper',
  hero = false,
  transitionName,
  morph = false,
  as: Tag = 'figure',
}: PrintProps) {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // Seen already in this visit (never true while hydrating, so it matches the prerendered page).
  const [state, setState] = useState<State>(() =>
    developedOnce.has(art.src) ? 'done' : 'idle'
  )
  const [gl, setGl] = useState(false)
  const ground = artGround[art.src] ?? '#0a3682'

  useEffect(() => {
    const el = root.current
    const cvs = canvas.current
    const img = el?.querySelector('img')
    if (!el || !cvs || !img) return
    const printer = getPrinter()
    if (!printer) {
      setState('done')
      return
    }
    setGl(true)

    let alive = true
    let off: (() => void) | null = null
    let p = 0
    let developed = false
    // The rinse: this print's own water, the drops waiting to go in, and how strongly it shows.
    let waves: Waves | null = null
    let calm = true
    let wave = 0
    let lastInput = 0
    const drops: number[][] = []
    const trail = new Wake(
      (x, y, radius, strength) => {
        if (drops.length < 24) drops.push([x, 1 - y, radius, strength])
      },
      { radius: 0.03, touch: 0.018, base: 0.01, gain: 8, max: 0.04 }
    )
    const seed = Math.random() * 100
    const start = develop === 'paper' ? PAPER : rgb(ground)
    const mode = develop === 'paper' ? 0 : 1
    // window.__printSlow stretches the develop for checking it frame by frame.
    const slow =
      (window as unknown as { __printSlow?: number }).__printSlow ?? 1
    const duration = (hero ? 1500 : 2000) * slow
    let t0 = 0
    let current: State = 'idle'
    // Read once per develop (it only changes with the layout): a computed-style read every frame forces a style pass.
    let pos = ''
    const set = (s: State) => {
      if (s === current) return
      current = s
      setState(s)
    }

    const frame = (_time: number, dt: number) => {
      if (!alive) return
      if (!developed) {
        if (!t0) t0 = performance.now()
        const x = Math.min(1, (performance.now() - t0) / duration)
        // Quick to start, slow to finish, like the chemistry.
        p = 1 - Math.pow(1 - x, 1.2)
        if (x >= 1) {
          p = 1
          developed = true
          developedOnce.add(art.src)
        }
      }
      // The water shows at full strength while the pointer plays in it, then settles and eases away (also
      // under a pointer that has come to rest, so nothing runs for a still picture).
      const stirred = performance.now() - lastInput < 900
      if (stirred && waves) wave = 1
      else wave = Math.max(0, wave - dt / 700)
      if (waves && calm && wave > 0) {
        waves.clear()
        calm = false
      }
      const ok = printer.draw({
        img,
        target: cvs,
        p,
        mode,
        start,
        seed,
        objectPosition: (pos ||= getComputedStyle(img).objectPosition),
        waves,
        drops,
        wave: wave * wave * (3 - 2 * wave),
      })
      if (!ok && !developed) {
        // The image or the shader is not ready (or the context went): show the plain image, and start the develop's
        // clock only once it can be drawn.
        if (printer.lost) finish()
        else t0 = 0
        return
      }
      if (developed && wave === 0) finish()
      else if (developed && current === 'developing') set('done')
    }
    const finish = () => {
      off?.()
      off = null
      developed = true
      calm = true
      drops.length = 0
      set('done')
    }
    const run = () => {
      if (!off) off = onTick(frame, ORDER.gl)
    }

    const begin = () => {
      const go = () => {
        if (!alive) return
        set('developing')
        t0 = 0
        run()
      }
      if (img.complete && img.naturalWidth) img.decode().then(go, go)
      else {
        img.addEventListener('load', () => img.decode().then(go, go), {
          once: true,
        })
        img.addEventListener('error', () => alive && setState('done'), {
          once: true,
        })
        // A lazy image off screen until now: ask for it.
        img.loading = 'eager'
      }
    }

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        begin()
      },
      { threshold: hero ? 0.01 : 0.28 }
    )
    if (developedOnce.has(art.src)) {
      p = 1
      developed = true
      set('done')
    } else io.observe(el)

    // Rinse under a fine pointer once the print is finished.
    const stir = (e: PointerEvent) => {
      if (!developed || !fine()) return
      const b = cvs.getBoundingClientRect()
      if (!b.width || !b.height) return
      if (!waves) waves = printer.createWaves()
      if (!waves) return
      lastInput = performance.now()
      if (e.type === 'pointerenter') pos = ''
      trail.move(
        (e.clientX - b.left) / b.width,
        (e.clientY - b.top) / b.height,
        b.width / b.height
      )
      set('rinse')
      run()
    }
    const onLeave = () => trail.leave()
    el.addEventListener('pointerenter', stir)
    el.addEventListener('pointermove', stir)
    el.addEventListener('pointerleave', onLeave)

    return () => {
      alive = false
      io.disconnect()
      off?.()
      waves?.free()
      el.removeEventListener('pointerenter', stir)
      el.removeEventListener('pointermove', stir)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [art.src, develop, ground, hero])

  return (
    <Tag
      ref={root}
      className={`print ${className}`}
      data-state={state}
      data-develop={develop}
      data-gl={gl ? 'true' : undefined}
      data-morph={morph || transitionName ? '' : undefined}
      style={
        {
          '--print-start': develop === 'paper' ? 'var(--paper)' : ground,
          viewTransitionName: transitionName,
          viewTransitionClass: transitionName ? 'art' : undefined,
        } as CSSProperties
      }
    >
      <Img
        src={art.src}
        alt={decorative ? '' : art.alt}
        sizes={sizes}
        eager={eager || hero}
        className="print__img"
      />
      <canvas ref={canvas} className="print__canvas" aria-hidden="true" />
    </Tag>
  )
}
