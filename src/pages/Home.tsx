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
  const [artOn, setArtOn] = useState(false)
  const artSeen = useRef(false)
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

    const heroOut =
      Math.round(
        clamp((t - hero.fade[0]) / (hero.fade[1] - hero.fade[0])) * 1000
      ) / 1000
    if (heroOut !== L.hero) {
      L.hero = heroOut
      root.style.setProperty('--hero-out', String(heroOut))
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
      root.style.setProperty('--draw', String(drawP))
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
      root.style.setProperty('--progress', String(fill))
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
    scheduleTone()
    if (t >= 700 && !artSeen.current) {
      artSeen.current = true
      setArtOn(true)
    }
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
          <canvas
            ref={water}
            className="film__water"
            aria-hidden="true"
          />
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

            <div
              className="chapter printing"
              data-layers="off"
              data-on-key="printing"
              data-at={printing.on[0] + 60}
              data-still="K5"
            >
              <div className="wrap chapter__wrap">
                <div className="sheet">
                  <h2 className="sheet__title t-h2">{printing.title}</h2>
                  <ol className="sheet__entries">
                    {printing.entries.map((e, i) => (
                      <li
                        key={e.title}
                        className="entry"
                        data-on-key={`entry${i}`}
                      >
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

            <ProjectsChapter artOn={artOn || still} />

            <Readouts onJump={jump} />
          </div>
        </div>

        <div className="film__track" aria-hidden="true" />
        <Closing variant="home" />
      </section>
    </div>
  )
}

function ProjectsChapter({ artOn }: { artOn: boolean }) {
  const [hover, setHover] = useState<string | null>(null)
  const [leader, setLeader] = useState<string>('')
  const sheet = useRef<HTMLDivElement>(null)
  const figure = useRef<HTMLDivElement>(null)

  const show = (slug: string, row: HTMLElement) => {
    setHover(slug)
    const box = sheet.current?.parentElement?.getBoundingClientRect()
    const fig = figure.current?.getBoundingClientRect()
    const r = row.getBoundingClientRect()
    if (!box || !fig) return
    const x0 = r.right - box.left + 12
    const y0 = r.top + r.height / 2 - box.top
    const x1 = fig.left - box.left - 1
    const y1 = fig.top + fig.height / 2 - box.top
    const mid = x0 + Math.max(16, (x1 - x0) * 0.4)
    setLeader(
      `M${x0.toFixed(1)} ${y0.toFixed(1)} H${mid.toFixed(1)} L${(mid + Math.abs(y1 - y0) * 0.35).toFixed(1)} ${y1.toFixed(1)} H${x1.toFixed(1)}`
    )
  }

  return (
    <div
      className="chapter projects-ch"
      data-on-key="projects"
      data-at={projectsChapter.on[0] + 50}
      data-still="K7"
    >
      <div className="wrap chapter__wrap">
        <div
          ref={sheet}
          className="sheet sheet--index"
          onMouseLeave={() => setHover(null)}
        >
          <h2 className="sheet__title t-h2">{projectsChapter.title}</h2>
          <ul className="index">
            {projects.map((p, i) => (
              <li
                key={p.slug}
                className="index__item"
                style={{ '--i': i } as CSSProperties}
              >
                <Link
                  to={`/projects/${p.slug}`}
                  viewTransition
                  className="index__row"
                  onMouseEnter={e => show(p.slug, e.currentTarget)}
                  onFocus={e => show(p.slug, e.currentTarget)}
                  onBlur={() => setHover(null)}
                >
                  <span className="index__title">{p.title}</span>
                  <span className="index__kind">{p.kind}</span>
                  <svg
                    className="arrow index__arrow"
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M2 8 H13 M9 4 L13 8 L9 12" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to={projectsChapter.more.to}
            viewTransition
            className="sheet__more t-ui"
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
        <div
          ref={figure}
          className="preview"
          data-on={hover ? 'true' : 'false'}
          aria-hidden="true"
        >
          {artOn &&
            projects.map(p => (
              <img
                key={p.slug}
                className="preview__img"
                data-on={hover === p.slug ? 'true' : 'false'}
                src={p.art.src.replace(/\.webp$/, '-w640.webp')}
                alt=""
                width={640}
                height={427}
                loading="lazy"
                decoding="async"
              />
            ))}
        </div>
        <svg
          className="leader"
          aria-hidden="true"
          focusable="false"
          data-on={hover ? 'true' : 'false'}
        >
          {leader && <path key={leader} d={leader} pathLength={1} />}
        </svg>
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
