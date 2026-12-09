import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { Link } from 'react-router-dom'
import {
  FilmPlayer,
  type FrameState,
  type Rect,
  type Tone,
} from '../film/player'
import { UNITS, cameraAt, unitsAt } from '../film/timeline'
import { FILM_BASE, still as stillUrl } from '../film/assets'
import {
  about,
  chapters,
  hero,
  printing,
  projectsChapter,
} from '../content/home'
import { projects } from '../content/projects'
import columns from '../content/columns.json'
import nozzle from '../content/nozzle.json'
import { person } from '../content/site'
import { Closing } from '../components/Closing'
import { addToneRegion, scheduleTone } from '../lib/tone'
import { reducedMotion, scrollToY } from '../lib/scroll'
import { useWater } from '../gl/useWater'

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/** Scroll unit (viewport heights) the progress scale jumps to for each chapter: the middle of its hold. */
function chapterUnits(at: number): number {
  if (at < 0) return UNITS + 1
  return (unitsAt(at, 'first') + unitsAt(at, 'last')) / 2
}

/** Progress along the scale: the four chapter ticks are evenly spaced, so the fill runs piecewise between them. */
const STOPS = [0, ...chapters.map(c => chapterUnits(c.at))]
function progressAt(u: number): number {
  if (u <= 0) return 0
  for (let i = 0; i < STOPS.length - 1; i++) {
    if (u <= STOPS[i + 1])
      return (
        (i + (u - STOPS[i]) / (STOPS[i + 1] - STOPS[i])) / (STOPS.length - 1)
      )
  }
  return 1
}

/** White or ink for text over the film, from the brightness underneath, with a dead band so it never flickers. */
function pickTone(current: Tone, luma: number): Tone {
  if (Number.isNaN(luma)) return current
  if (current === 'light') return luma > 146 ? 'ink' : 'light'
  return luma < 122 ? 'light' : 'ink'
}

type ToneKey = 'navL' | 'navR' | 'readL' | 'readR'
const LINKS = 5

function stillMode(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('still-film')
  )
}

export default function Home() {
  const [still, setStill] = useState(false)
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const water = useRef<HTMLCanvasElement>(null)
  const ui = useRef<HTMLDivElement>(null)
  const player = useRef<FilmPlayer | null>(null)
  const callouts = useRef<Callouts | null>(null)
  // The elements that use the film's custom properties. Each property is written on the element that reads it,
  // not on the shared root, so a change restyles that element alone and not the whole overlay.
  const els = useRef<{
    hero: HTMLElement | null
    about: HTMLElement | null
    fill: HTMLElement | null
    readL: HTMLElement | null
    readR: HTMLElement | null
  } | null>(null)
  const printingCallout = useRef<Callouts | null>(null)
  const tones = useRef<Record<ToneKey, Tone>>({
    navL: 'light',
    navR: 'light',
    readL: 'light',
    readR: 'light',
  })
  const rects = useRef<Partial<Record<ToneKey, Rect>>>({})
  const linkTones = useRef<Tone[]>(
    Array.from({ length: LINKS }, () => 'light' as Tone)
  )
  const linkRects = useRef<(Rect | undefined)[]>([])

  // Reduced motion and save-data get the stills instead of the film (decided before first paint in index.html).
  useEffect(() => {
    setStill(stillMode())
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => {
      const saveData = (
        navigator as Navigator & { connection?: { saveData?: boolean } }
      ).connection?.saveData
      document.documentElement.classList.toggle(
        'still-film',
        mq.matches || !!saveData
      )
      setStill(stillMode())
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // At the end of the film the loop under the closing section becomes water you can touch.
  useWater(
    water,
    section,
    () =>
      stage.current?.classList.contains('is-looping') ? video.current : null,
    { enabled: !still }
  )

  // Everything that follows the film is written straight to the DOM, once per animation frame at most.
  const last = useRef({
    hero: -1,
    metres: NaN,
    pitch: NaN,
    fill: -1,
    chapter: '',
    on: '',
    drawP: -1,
    toneL: '',
    toneR: '',
    fade: '',
    layers: '',
  })
  const onFrame = useCallback((s: FrameState) => {
    const root = ui.current
    const p = player.current
    if (!root) return
    const L = last.current
    const t = s.t
    const E = (els.current ??= {
      hero: root.querySelector<HTMLElement>('.hero__wrap'),
      about: root.querySelector<HTMLElement>('.about__block'),
      fill: root.querySelector<HTMLElement>('.scale__fill'),
      readL: root.querySelector<HTMLElement>('.readout--depth'),
      readR: root.querySelector<HTMLElement>('.readout--scale'),
    })

    const heroOut =
      Math.round(
        clamp((t - hero.fade[0]) / (hero.fade[1] - hero.fade[0])) * 1000
      ) / 1000
    if (heroOut !== L.hero) {
      L.hero = heroOut
      E.hero?.style.setProperty('--hero-out', String(heroOut))
      root.dataset.hero = heroOut >= 1 ? 'gone' : 'here'
    }

    const on: string[] = []
    if (t >= about.on[0] && t < about.on[1]) on.push('about')
    if (t >= printing.on[0] && t < printing.on[1]) on.push('printing')
    for (let i = 0; i < printing.entries.length; i++)
      if (t >= printing.entries[i].at && t < printing.on[1])
        on.push(`entry${i}`)
    if (t >= projectsChapter.on[0] && t < projectsChapter.on[1])
      on.push('projects')
    const onKey = on.join(' ')
    if (onKey !== L.on) {
      L.on = onKey
      root.querySelectorAll<HTMLElement>('[data-on-key]').forEach(el => {
        el.classList.toggle('is-on', on.includes(el.dataset.onKey!))
      })
    }

    const drawP =
      Math.round(
        clamp((t - about.draw[0]) / (about.draw[1] - about.draw[0])) * 1000
      ) / 1000
    if (drawP !== L.drawP) {
      L.drawP = drawP
      E.about?.style.setProperty('--draw', String(drawP))
    }

    const cam = cameraAt(t)
    const metres = Math.round(cam.metres * 10) / 10
    if (metres !== L.metres) {
      L.metres = metres
      const value = root.querySelector<HTMLElement>('[data-r="value"]')
      const unit = root.querySelector<HTMLElement>('[data-r="unit"]')
      const marker = root.querySelector<HTMLElement>('[data-r="marker"]')
      if (value && unit) {
        if (metres >= 0.5) {
          value.textContent = `${Math.round(metres)} m`
          unit.textContent = 'above sea level'
        } else if (metres > -0.5) {
          value.textContent = '0 m'
          unit.textContent = 'at sea level'
        } else {
          value.textContent = `${(-metres).toFixed(1)} m`
          unit.textContent = 'below the surface'
        }
      }
      if (marker)
        marker.style.transform = `translateY(${(clamp((100 - metres) / 120) * 100).toFixed(2)}%)`
    }
    const pitch = Math.round(cam.pitch)
    if (pitch !== L.pitch) {
      L.pitch = pitch
      const el = root.querySelector<HTMLElement>('[data-r="pitch"]')
      if (el)
        el.textContent =
          pitch <= -89
            ? 'Camera pointing straight down'
            : pitch < -1
              ? `Camera tilted ${-pitch}° down`
              : pitch > 1
                ? `Camera tilted ${pitch}° up`
                : 'Camera level'
    }

    const fill = Math.round(progressAt(s.u) * 1000) / 1000
    if (fill !== L.fill) {
      L.fill = fill
      E.fill?.style.setProperty('--progress', String(fill))
    }
    let current = ''
    for (const c of chapters)
      if (s.u >= chapterUnits(c.at) - 0.9) current = c.id
    if (current !== L.chapter) {
      L.chapter = current
      root.querySelectorAll<HTMLElement>('[data-tick]').forEach(el => {
        el.toggleAttribute('data-current', el.dataset.tick === current)
      })
    }

    const fade = s.u > UNITS - 0.15 ? 'out' : 'in'
    if (fade !== L.fade) {
      L.fade = fade
      root.dataset.readouts = fade
    }

    // Layers of the printing sheet: it extends as each entry arrives with the column's layers.
    let layers = 0
    for (const e of printing.entries) if (t >= e.at) layers++
    const layerKey =
      t >= printing.on[0] && t < printing.on[1] ? String(layers) : 'off'
    if (layerKey !== L.layers) {
      L.layers = layerKey
      const el = root.querySelector<HTMLElement>('.printing')
      if (el) el.dataset.layers = layerKey
    }

    if (p) {
      const tn = tones.current
      const r = rects.current
      const fallback = p.tone()
      for (const key of ['navL', 'navR', 'readL', 'readR'] as ToneKey[]) {
        const rect = r[key]
        const luma = rect ? p.lumaUnder(rect, s.index) : NaN
        if (Number.isNaN(luma)) {
          tn[key] =
            key === 'navL'
              ? fallback.left
              : key === 'navR'
                ? fallback.right
                : key === 'readL'
                  ? fallback.cornerL
                  : fallback.cornerR
        } else tn[key] = pickTone(tn[key], luma)
      }
      const lt = linkTones.current
      linkRects.current.forEach((rect, i) => {
        if (rect) lt[i] = pickTone(lt[i], p.lumaUnder(rect, s.index))
      })
      if (tn.readL !== L.toneL || tn.readR !== L.toneR) {
        L.toneL = tn.readL
        L.toneR = tn.readR
        root.style.setProperty(
          '--readout-l',
          tn.readL === 'ink' ? 'var(--ink)' : '#fff'
        )
        root.style.setProperty(
          '--readout-r',
          tn.readR === 'ink' ? 'var(--ink)' : '#fff'
        )
        root.dataset.toneL = tn.readL
        root.dataset.toneR = tn.readR
      }
    }
    if (p) {
      printingCallout.current?.(s, p)
      callouts.current?.(s, p)
    }
    scheduleTone()
  }, [])

  useEffect(() => {
    if (still) return
    const sec = section.current
    const stg = stage.current
    const cvs = canvas.current
    const vid = video.current
    if (!sec || !stg || !cvs || !vid) return
    let fp: FilmPlayer
    try {
      fp = new FilmPlayer({
        section: sec,
        stage: stg,
        canvas: cvs,
        video: vid,
        onFrame,
        onFail: () => {
          document.documentElement.classList.add('still-film')
          setStill(true)
        },
      })
    } catch {
      document.documentElement.classList.add('still-film')
      setStill(true)
      return
    }
    player.current = fp
    const offTone = addToneRegion(
      sec,
      () => ({
        left: tones.current.navL,
        right: tones.current.navR,
        links: linkRects.current.some(Boolean)
          ? [...linkTones.current]
          : undefined,
      }),
      1
    )

    // Where the navbar and readouts sit, for reading the brightness under them.
    const measure = () => {
      const box = (sel: string) => {
        const el = document.querySelector<HTMLElement>(sel)
        if (!el) return undefined
        const b = el.getBoundingClientRect()
        return b.width && b.height
          ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
          : undefined
      }
      linkRects.current = [
        ...document.querySelectorAll<HTMLElement>('.nav__link'),
      ].map(el => {
        const b = el.getBoundingClientRect()
        return b.width && b.height
          ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
          : undefined
      })
      rects.current = {
        navL: box('.nav__name'),
        navR: box('.nav__links') ?? box('.nav__menu'),
        readL: box('.readout--depth'),
        readR: box('.readout--scale'),
      }
    }
    measure()
    document.fonts?.ready.then(measure).catch(() => undefined)
    const timer = window.setTimeout(measure, 1400)
    window.addEventListener('resize', measure)
    return () => {
      offTone()
      fp.destroy()
      player.current = null
      window.clearTimeout(timer)
      window.removeEventListener('resize', measure)
    }
  }, [still, onFrame])

  // The printing sheet is cut to the entries that have arrived; measure where each one ends.
  useEffect(() => {
    const sheet = ui.current?.querySelector<HTMLElement>('.printing .sheet')
    if (!sheet) return
    const measure = () => {
      const pad = parseFloat(getComputedStyle(sheet).paddingBottom) || 0
      const title = sheet.querySelector<HTMLElement>('.sheet__title')
      const entries = sheet.querySelectorAll<HTMLElement>('.entry')
      if (title)
        sheet.style.setProperty(
          '--h0',
          `${title.offsetTop + title.offsetHeight + pad}px`
        )
      entries.forEach((e, i) =>
        sheet.style.setProperty(
          `--h${i + 1}`,
          `${e.offsetTop + e.offsetHeight + pad}px`
        )
      )
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(sheet)
    return () => ro.disconnect()
  }, [])

  // In still mode the navbar follows the page like every other page, light over the photographs.
  useEffect(() => {
    if (!still) return
    const els = ui.current?.querySelectorAll('[data-still]') ?? []
    const offs = [...els].map(el => addToneRegion(el, 'light', 1))
    return () => offs.forEach(off => off())
  }, [still])

  // Keyboard users who tab into a chapter that is not on screen are taken to it.
  const onFocus = useCallback(
    (e: React.FocusEvent) => {
      if (still) return
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-at]')
      const p = player.current
      if (!el || !p) return
      if (el.classList.contains('is-on')) return
      const at = Number(el.dataset.at)
      window.scrollTo(0, p.scrollYFor(chapterUnits(at)))
    },
    [still]
  )

  const jump = (at: number) => {
    const p = player.current
    if (!p) return
    const target =
      at < 0
        ? document.documentElement.scrollHeight - window.innerHeight
        : p.scrollYFor(chapterUnits(at))
    scrollToY(target, { duration: reducedMotion() ? 0 : undefined })
  }

  const [first, ...rest] = person.name.split(' ')

  return (
    <div className="home">
      <section
        ref={section}
        className="film"
        aria-label="Introduction"
        style={{ '--units': UNITS } as CSSProperties}
      >
        <div ref={stage} className="film__stage">
          <picture className="film__poster">
            <source
              media="(max-aspect-ratio: 31/50)"
              srcSet={`${FILM_BASE}/p544/0000.avif`}
              type="image/avif"
            />
            <source srcSet={`${FILM_BASE}/w1920/0000.avif`} type="image/avif" />
            <img
              src={stillUrl('K1', 1920, 'jpg')}
              alt=""
              width={1920}
              height={1080}
              decoding="async"
              {...{ fetchpriority: 'high' }}
            />
          </picture>
          <canvas ref={canvas} className="film__canvas" aria-hidden="true" />
          <video
            ref={video}
            className="film__loop"
            muted
            playsInline
            loop
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            disablePictureInPicture
          />
          <canvas ref={water} className="film__water" aria-hidden="true" />
          <div className="film__shade" aria-hidden="true" />

          <div
            ref={ui}
            className="film__ui"
            data-hero="here"
            data-readouts="in"
            onFocus={onFocus}
          >
            <div className="chapter hero" data-still="K1">
              <div className="wrap hero__wrap">
                <h1 className="hero__name">
                  <span>{first}</span> <span>{rest.join(' ')}</span>
                </h1>
                <p className="hero__lines t-lead">
                  {hero.lines.map(line => (
                    <span key={line}>{line}</span>
                  ))}
                </p>
              </div>
            </div>

            <div
              className="chapter about"
              data-on-key="about"
              data-at={about.on[0] + 30}
              data-still="K3"
            >
              <div className="wrap about__wrap">
                <div className="about__block">
                  <span className="about__frame" aria-hidden="true">
                    <i className="af af--t" />
                    <i className="af af--r" />
                    <i className="af af--b" />
                    <i className="af af--l" />
                  </span>
                  <span
                    className="about__cross about__cross--tl"
                    aria-hidden="true"
                  />
                  <span
                    className="about__cross about__cross--br"
                    aria-hidden="true"
                  />
                  <span className="about__dim" aria-hidden="true">
                    {Array.from({ length: 11 }, (_, i) => (
                      <i key={i} style={{ left: `${i * 10}%` }} />
                    ))}
                  </span>
                  <h2
                    className="about__title t-h2 rise"
                    style={{ '--i': 0 } as CSSProperties}
                  >
                    {about.title}
                  </h2>
                  <p
                    className="about__text t-lead rise"
                    style={{ '--i': 1 } as CSSProperties}
                  >
                    {about.text}
                  </p>
                  <dl className="about__facts">
                    {about.facts.map((f, i) => (
                      <div
                        key={f.label}
                        className="rise"
                        style={{ '--i': i + 2 } as CSSProperties}
                      >
                        <dt>{f.label}</dt>
                        <dd>{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>

            <PrintingChapter bind={printingCallout} />

            <ProjectsChapter bind={callouts} />

            <Readouts onJump={jump} />
          </div>
        </div>

        <div className="film__track" aria-hidden="true" />
        <Closing variant="home" />
      </section>
    </div>
  )
}

type Callouts = (s: FrameState, p: FilmPlayer) => void

/** Distance from the top of `ancestor` to the top of `el`, by layout (transforms ignored). */
function offsetWithin(el: HTMLElement, ancestor: HTMLElement): number {
  let y = 0
  let node: HTMLElement | null = el
  while (node && node !== ancestor) {
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return y
}

/** The 3D printing sheet. It extends layer by layer as the entries arrive, and a leader runs from the newest one to
 *  the nozzle printing the column (tracked, content/nozzle.json), flagged with the layer it is on. */
function PrintingChapter({
  bind,
}: {
  bind: React.MutableRefObject<Callouts | null>
}) {
  const svg = useRef<SVGSVGElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const tag = useRef<HTMLSpanElement>(null)
  // The sheet's right edge and the height of each anchor (title, then each entry's title), in drawing coordinates.
  const anchors = useRef<{ x: number; ys: number[] } | null>(null)
  const shown = useRef(false)

  const measure = useCallback(() => {
    const drawing = svg.current?.getBoundingClientRect()
    const paper = sheet.current
    if (!drawing || !paper) return
    const box = paper.getBoundingClientRect()
    const centre = (el: HTMLElement | null) =>
      el
        ? box.top - drawing.top + offsetWithin(el, paper) + el.offsetHeight / 2
        : NaN
    anchors.current = {
      x: box.right - drawing.left,
      ys: [
        centre(paper.querySelector<HTMLElement>('.sheet__title')),
        ...[...paper.querySelectorAll<HTMLElement>('.entry__title')].map(
          centre
        ),
      ],
    }
  }, [])

  useEffect(() => {
    measure()
    document.fonts?.ready.then(measure).catch(() => undefined)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])

  useEffect(() => {
    const { in: on, out } = printing.callout
    bind.current = (s, p) => {
      const drawing = svg.current
      if (!drawing) return
      const f = s.drawn >= 0 ? s.drawn : s.index
      const draw = Math.min(
        clamp((f - on[0]) / (on[1] - on[0])),
        clamp((out[1] - f) / (out[1] - out[0]))
      )
      if (draw <= 0) {
        if (shown.current) {
          shown.current = false
          drawing.dataset.callouts = 'off'
          drawing.style.setProperty('--draw', '0')
          tag.current?.removeAttribute('data-on')
        }
        return
      }
      if (!shown.current) {
        shown.current = true
        measure()
      }
      const a = anchors.current
      if (!a) return
      drawing.dataset.callouts = draw >= 1 ? 'full' : 'drawing'
      drawing.style.setProperty('--draw', draw.toFixed(3))
      // The leader starts beside the newest entry, sliding down to each one as it arrives.
      let y = a.ys[0]
      printing.entries.forEach((e, k) => {
        const to = a.ys[k + 1]
        if (Number.isNaN(to)) return
        const k01 = clamp((s.t - e.at) / 10)
        y += (to - y) * (k01 * k01 * (3 - 2 * k01))
      })
      const at = Math.max(nozzle.from, Math.min(nozzle.to, f)) - nozzle.from
      const [nx, ny] = nozzle.tips[at]
      const tip = p.toScreen(nx, ny, f)
      const g = drawing.querySelector<SVGGElement>('.callout')
      if (!g) return
      const [leader, dot, ring] = g.children as unknown as [
        SVGPathElement,
        SVGCircleElement,
        SVGCircleElement,
      ]
      leader.setAttribute(
        'd',
        `M${(a.x + 10).toFixed(1)} ${y.toFixed(1)} h16 L${tip.x.toFixed(1)} ${tip.y.toFixed(1)}`
      )
      for (const c of [dot, ring]) {
        c.setAttribute('cx', tip.x.toFixed(1))
        c.setAttribute('cy', tip.y.toFixed(1))
      }
      const t = tag.current
      if (t) {
        t.style.transform = `translate(${(tip.x + 16).toFixed(1)}px, ${(tip.y - 16).toFixed(1)}px) translateY(-100%)`
        t.toggleAttribute('data-on', draw >= 1)
      }
    }
    return () => {
      bind.current = null
    }
  }, [bind, measure])

  return (
    <div
      className="chapter printing"
      data-layers="off"
      data-on-key="printing"
      data-at={printing.on[0] + 60}
      data-still="K5"
    >
      <svg
        ref={svg}
        className="callouts callouts--printing"
        aria-hidden="true"
        focusable="false"
        data-callouts="off"
      >
        <g className="callout">
          <path className="callout__leader" pathLength={1} />
          <circle className="callout__dot" r="3" />
          <circle className="callout__ring" r="10" />
        </g>
      </svg>
      <span
        ref={tag}
        className="callout__tag callout__tag--layer"
        aria-hidden="true"
      >
        Layer <b className="tnum">{printing.callout.layer}</b>
      </span>
      <div className="wrap chapter__wrap">
        <div ref={sheet} className="sheet">
          <h2 className="sheet__title t-h2">{printing.title}</h2>
          <ol className="sheet__entries">
            {printing.entries.map((e, i) => (
              <li key={e.title} className="entry" data-on-key={`entry${i}`}>
                <Link to={e.to} viewTransition className="entry__link">
                  <span className="entry__layer" aria-hidden="true" />
                  <span className="entry__title t-h3">{e.title}</span>
                  <span className="entry__meta t-small">{e.meta}</span>
                  <span className="entry__text">{e.text}</span>
                  <svg
                    className="arrow entry__arrow"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M2 8 H13 M9 4 L13 8 L9 12" />
                  </svg>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}

/** The projects as the drawing's parts list: each row's balloon has a leader to the top of one of the seven columns,
 *  tracked through the shot (content/columns.json). Hover a row or a column and the pair lights up. */
function ProjectsChapter({
  bind,
}: {
  bind: React.MutableRefObject<Callouts | null>
}) {
  const [hot, setHot] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const hits = useRef<(HTMLAnchorElement | null)[]>([])
  const tags = useRef<(HTMLSpanElement | null)[]>([])
  const starts = useRef<{ x: number; y: number }[]>([])
  const shown = useRef(false)

  // Where each row's balloon ends, in the drawing's coordinates.
  const measure = useCallback(() => {
    const box = svg.current?.getBoundingClientRect()
    const balloons =
      list.current?.querySelectorAll<HTMLElement>('.parts__balloon')
    if (!box || !balloons) return
    starts.current = [...balloons].map(el => {
      const r = el.getBoundingClientRect()
      return { x: r.right - box.left, y: r.top + r.height / 2 - box.top }
    })
  }, [])

  useEffect(() => {
    measure()
    document.fonts?.ready.then(measure).catch(() => undefined)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])

  useEffect(() => {
    const [a, b] = projectsChapter.callouts.in
    const [c, d] = projectsChapter.callouts.out
    bind.current = (s, p) => {
      const el = root.current
      const drawing = svg.current
      if (!el || !drawing) return
      const f = s.drawn >= 0 ? s.drawn : s.index
      const draw = Math.min(clamp((f - a) / (b - a)), clamp((d - f) / (d - c)))
      if (draw <= 0) {
        if (shown.current) {
          shown.current = false
          el.dataset.callouts = 'off'
          drawing.style.setProperty('--draw', '0')
        }
        return
      }
      if (!shown.current) {
        shown.current = true
        measure()
      }
      el.dataset.callouts = draw >= 1 ? 'full' : 'drawing'
      drawing.style.setProperty('--draw', draw.toFixed(3))
      const at = Math.max(columns.from, Math.min(columns.to, f)) - columns.from
      const tops = columns.tops[at]
      const points = projects.map((_, k) =>
        p.toScreen(tops[2 * k], tops[2 * k + 1], f)
      )
      // Every leader turns at the same x, just short of the farthest column, and runs level into its column's
      // top: the rows and the tops are in the same order, so no two leaders can cross. A top lower than a column
      // to its left (the half-built column in front of the tall one) would take its leader through that column,
      // so its leader runs level above every top and drops onto it.
      const turn = Math.min(...points.map(t => t.x)) - 18
      const over = Math.min(...points.map(t => t.y)) - 30
      const groups = drawing.querySelectorAll<SVGGElement>('.callout')
      groups.forEach((g, k) => {
        const start = starts.current[k]
        const top = points[k]
        const x = top.x.toFixed(1)
        const y = top.y.toFixed(1)
        const drop = points.some(
          (o, j) => j !== k && o.x < top.x && o.y < top.y
        )
        const run = drop ? over.toFixed(1) : y
        const [leader, dot, ring] = g.children as unknown as [
          SVGPathElement,
          SVGCircleElement,
          SVGCircleElement,
        ]
        if (start) {
          const x0 = start.x + 6
          const xt = Math.max(x0 + 26, turn)
          leader.setAttribute(
            'd',
            `M${x0.toFixed(1)} ${start.y.toFixed(1)} h10 L${xt.toFixed(1)} ${run} H${x}${drop ? ` V${y}` : ''}`
          )
        }
        dot.setAttribute('cx', x)
        dot.setAttribute('cy', y)
        ring.setAttribute('cx', x)
        ring.setAttribute('cy', y)
        const tag = tags.current[k]
        if (tag)
          tag.style.transform = `translate(${(top.x + 14).toFixed(1)}px, ${((drop ? over : top.y) - 14).toFixed(1)}px) translateY(-100%)`
        // The column's own link: as big as the gap to its neighbours allows.
        const hit = hits.current[k]
        if (hit) {
          let gap = 44
          points.forEach((o, j) => {
            if (j !== k)
              gap = Math.min(gap, Math.hypot(o.x - top.x, o.y - top.y))
          })
          const r = Math.max(8, Math.min(22, gap / 2))
          hit.style.width = hit.style.height = `${(r * 2).toFixed(1)}px`
          hit.style.transform = `translate(${(top.x - r).toFixed(1)}px, ${(top.y - r).toFixed(1)}px)`
        }
      })
    }
    return () => {
      bind.current = null
    }
  }, [bind, measure])

  return (
    <div
      ref={root}
      className="chapter projects-ch"
      data-on-key="projects"
      data-at={projectsChapter.on[0] + 50}
      data-still="K7"
      data-callouts="off"
      data-hot={hot === null ? undefined : ''}
    >
      <svg ref={svg} className="callouts" aria-hidden="true" focusable="false">
        {projects.map((p, i) => (
          <g
            key={p.slug}
            className="callout"
            data-hot={hot === i ? '' : undefined}
          >
            <path className="callout__leader" pathLength={1} />
            <circle className="callout__dot" r="3" />
            <circle className="callout__ring" r="10" />
          </g>
        ))}
      </svg>
      {projects.map((p, i) => (
        <span
          key={p.slug}
          ref={el => {
            tags.current[i] = el
          }}
          className="callout__tag"
          data-hot={hot === i ? '' : undefined}
          aria-hidden="true"
        >
          {p.title}
        </span>
      ))}
      {projects.map((p, i) => (
        <Link
          key={p.slug}
          ref={el => {
            hits.current[i] = el
          }}
          to={`/projects/${p.slug}`}
          viewTransition
          className="callout__hit"
          tabIndex={-1}
          aria-hidden="true"
          onMouseEnter={() => setHot(i)}
          onMouseLeave={() => setHot(null)}
        />
      ))}
      <div className="wrap chapter__wrap">
        <div className="parts">
          <h2 className="parts__title t-h2">{projectsChapter.title}</h2>
          <ol ref={list} className="parts__list">
            {projects.map((p, i) => (
              <li
                key={p.slug}
                className="parts__item"
                style={{ '--i': i } as CSSProperties}
                data-hot={hot === i ? '' : undefined}
              >
                <Link
                  to={`/projects/${p.slug}`}
                  viewTransition
                  className="parts__row"
                  onMouseEnter={() => setHot(i)}
                  onMouseLeave={() => setHot(null)}
                  onFocus={() => setHot(i)}
                  onBlur={() => setHot(null)}
                >
                  <span className="parts__name">{p.title}</span>
                  <span className="parts__kind">{p.kind}</span>
                  <span className="parts__balloon tnum" aria-hidden="true">
                    {i + 1}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <Link
            to={projectsChapter.more.to}
            viewTransition
            className="parts__more t-ui"
          >
            {projectsChapter.more.label}
            <svg
              className="arrow"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M2 8 H13 M9 4 L13 8 L9 12" />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  )
}

function Readouts({ onJump }: { onJump: (at: number) => void }) {
  return (
    <div className="readouts" aria-hidden="true">
      <div className="readout readout--depth">
        <div className="gauge">
          <span className="gauge__line" />
          {[100, 80, 60, 40, 20, 0, -20].map(m => (
            <span
              key={m}
              className={`gauge__tick${m === 0 ? ' gauge__tick--sea' : ''}`}
              style={{ top: `${((100 - m) / 120) * 100}%` }}
            />
          ))}
          <span className="gauge__marker" data-r="marker">
            <span />
          </span>
        </div>
        <div className="readout__text">
          <p className="readout__value tnum">
            <span data-r="value">38 m</span>{' '}
            <span data-r="unit" className="readout__unit">
              above sea level
            </span>
          </p>
          <p className="readout__sub" data-r="pitch">
            Camera level
          </p>
        </div>
      </div>

      <div className="readout readout--scale">
        <div className="scale">
          <span className="scale__line" />
          <span className="scale__fill" />
          {chapters.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className="scale__tick"
              data-tick={c.id}
              tabIndex={-1}
              style={{ left: `${((i + 1) / chapters.length) * 100}%` }}
              onClick={() => onJump(c.at)}
            >
              <span className="scale__label">{c.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
