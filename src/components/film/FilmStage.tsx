import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { FILM, FILM_SECONDS } from '../../content/film'
import { ABOUT, CHAPTERS, HERO } from '../../content/home'
import { FrameStore, frameUrl, posterUrl, type FilmProfile } from './frames'
import { getFilmNav, resetFilmNav, setFilmNav, type Tone } from './navState'
import { planFor, sampleAt, timecode, vhAt } from './timeline'
import { ToneSampler, toneFor, type Rect } from './tone'
import { Waterline } from './waterline'
import { Pause, Play } from '../ui/Icons'

/** Outro progress after which the About text shows and the film can be played in its frame. */
const PLAYABLE = 0.9
/** Brightness is read from the picture at most this often while it changes. */
const SAMPLE_MS = 90

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
})
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** Frames are 16:9 on landscape screens and 4:5 crops on phones. */
const ASPECT: Record<FilmProfile, number> = { desktop: 16 / 9, mobile: 4 / 5 }

/** The picture covering a box, centred. */
function cover(box: Rect, aspect: number): Rect {
  const w = Math.max(box.w, box.h * aspect)
  const h = w / aspect
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

/**
 * The phone window: edge to edge across the top, as tall as 4:5 allows while
 * leaving room for the words underneath.
 */
function phoneWindow(w: number, h: number): Rect {
  const wh = Math.round(Math.min(w * 1.25, Math.max(Math.min(w * 0.9, h * 0.5), h - 236)))
  return { x: 0, y: 0, w, h: wh }
}

/** Skip the in-between frames when the connection is slow or the reader has asked to save data. */
function fullRateAllowed(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (!c) return true
  if (c.saveData) return false
  return !['slow-2g', '2g', '3g'].includes(c.effectiveType ?? '')
}

const rectOf = (el: Element | null): Rect | null => {
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return null
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}

/** Where an element sits within the stage, ignoring the small moves of its fades. */
const layoutRect = (el: HTMLElement, root: HTMLElement): Rect | null => {
  const w = el.offsetWidth
  const h = el.offsetHeight
  if (!w || !h) return null
  let x = 0
  let y = 0
  let n: HTMLElement | null = el
  while (n && n !== root) {
    x += n.offsetLeft
    y += n.offsetTop
    n = n.offsetParent as HTMLElement | null
  }
  return n === root ? { x, y, w, h } : null
}

/**
 * Words over the picture, drawn twice: in ink, and in white for the darker
 * parts of the frame. The film shows each copy only where it reads (see
 * waterline.ts). Phones show the words under the picture, so once is enough.
 */
function Twice({ on, children }: { on: boolean; children: ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <>
      <span className="duo__ink">{children}</span>
      <span className="duo__lit" aria-hidden="true">
        {children}
      </span>
    </>
  )
}

/**
 * The film at the top of the homepage, scrubbed by scrolling. The stage is
 * pinned while the section scrolls past; the frame for each scroll position
 * is drawn on a canvas. On landscape screens the film ends by shrinking into
 * a picture beside the About text, where it can be played at its own speed.
 */
export function FilmStage({ profile, onUnsupported }: { profile: FilmProfile; onUnsupported?: () => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mobile = profile === 'mobile'
  const plan = useMemo(() => planFor(profile), [profile])
  const unsupportedRef = useRef(onUnsupported)
  unsupportedRef.current = onUnsupported

  useLayoutEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!section || !stage || !canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const must = <T extends HTMLElement = HTMLElement>(sel: string) => stage.querySelector(sel) as T
    const maybe = <T extends HTMLElement = HTMLElement>(sel: string) => stage.querySelector(sel) as T | null
    const all = (sel: string) => Array.from(stage.querySelectorAll<HTMLElement>(sel))

    const media = must('[data-media]')
    const poster = must<HTMLImageElement>('[data-poster]')
    const hero = must('[data-hero]')
    const chapters = all('[data-chapter]')
    const words = must('[data-words]')
    const progress = must('[data-progress]')
    const buffered = maybe('[data-buffered]')
    const tc = maybe('[data-tc]')
    const marks = all('[data-mark]')
    const ruler = maybe('[data-ruler]')
    const frame = maybe('[data-frame]')
    const grid = maybe('[data-grid]')
    const about = maybe('[data-about]')
    const cap = maybe('[data-cap]')
    const play = maybe<HTMLButtonElement>('[data-play]')

    let vw = 1
    let vh = 1
    let unit = 1
    let dpr = 1
    let win: Rect = { x: 0, y: 0, w: 1, h: 1 } // where the media box sits on the stage
    let fig: Rect = { x: 0, y: 0, w: 1, h: 1 } // where the film comes to rest (desktop)
    let sectionTop = 0
    let sectionHeight = 1
    let targetVh = 0
    let renderedVh = -1
    let raf = 0
    let dirty = true
    let alive = true
    let onScreen = true
    let firstDraw = false
    let lastClip = ''
    let lastTc = ''
    let focused = -1
    let bufferDirty = true
    let bufferDone = false
    const playback = { active: false, t: -1 }

    resetFilmNav()

    // ------------------------------------------------------------ frames
    let decodeErrors = 0
    // Tablets and phones held sideways get the 1080p frames; keep fewer decoded
    // there (each is about 8 MB) so the browser does not reload the tab.
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const store = new FrameStore(
      (i) => frameUrl(profile, i),
      FILM.frames,
      (i) => {
        bufferDirty = true
        if (Math.abs(i - focused) <= 64) dirty = true
      },
      {
        fetchConcurrency: mobile ? 6 : 8,
        decodeConcurrency: mobile ? 3 : 4,
        cacheSize: mobile ? 72 : coarse ? 24 : 52,
        ahead: mobile ? 44 : coarse ? 14 : 36,
        fullRate: fullRateAllowed(),
        onDecodeError: () => {
          decodeErrors++
          // nothing has ever decoded: this browser cannot show the film, so fall back to the stills
          if (!firstDraw && decodeErrors >= 2) unsupportedRef.current?.()
        },
      },
    )
    store.start()
    store.focus(0, 1)

    // ------------------------------------------------------------ brightness under the text
    const sampler = new ToneSampler(mobile ? 40 : 128, mobile ? 50 : 72)
    let sampledIdx = -1
    let sampledAt = 0
    let sampleTimer = 0
    let lastBmp: ImageBitmap | null = null
    let lastIdx = -1
    // The words over the picture wait (briefly) for its first reading, so they
    // never show in the wrong colour.
    let waitTimer = 0
    const showWords = () => {
      window.clearTimeout(waitTimer)
      words.classList.remove('is-waiting')
    }
    if (!mobile) {
      words.classList.add('is-waiting')
      waitTimer = window.setTimeout(showWords, 700)
    }
    const takeSample = () => {
      sampleTimer = 0
      if (!lastBmp || lastIdx === sampledIdx) return
      sampler.read(lastBmp)
      sampledIdx = lastIdx
      sampledAt = performance.now()
      dirty = true
    }
    // the poster stands in until the first frame is decoded
    const samplePoster = () => {
      if (sampler.hasFrame || !poster.complete || !poster.naturalWidth) return
      sampler.read(poster)
      dirty = true
    }
    poster.addEventListener('load', samplePoster)
    samplePoster()

    // every line of text over the picture reads its own patch of it, so a
    // title over pale sky and a sentence over deep water each get the right colour
    type Probe = { el: HTMLElement; rect: Rect | null; tone?: Tone }
    const probes: Probe[] = all('[data-probe]').map((el) => ({ el, rect: null }))
    const lines = all('[data-duo]').map(
      (el) =>
        new Waterline(
          el,
          el.firstElementChild as HTMLElement,
          el.lastElementChild as HTMLElement,
          chapters.findIndex((c) => c.contains(el)),
        ),
    )
    let snapLines = true
    let lastLines = performance.now()
    type NavProbe = { key: 'brand' | 'links' | 'time'; sels: string[]; rect: Rect | null }
    const navProbes: NavProbe[] = [
      { key: 'brand', sels: ['.nav__brand'], rect: null },
      // the links, or the Menu button where the links do not fit
      { key: 'links', sels: ['.nav__links', '.nav__menu'], rect: null },
      { key: 'time', sels: ['.nav__time'], rect: null },
    ]

    // ------------------------------------------------------------ geometry
    const measure = () => {
      for (const p of probes) p.rect = layoutRect(p.el, stage)
      const s = stage.getBoundingClientRect()
      for (const l of lines) {
        // across, only as far as the text reaches
        const range = document.createRange()
        range.selectNodeContents(l.ink)
        const t = range.getBoundingClientRect()
        l.measure(layoutRect(l.el, stage), t.width ? { x: t.left - s.left, w: t.width } : null)
      }
      snapLines = true
      // the bar is fixed to the top of the screen, as the stage is while it is pinned
      for (const p of navProbes) {
        p.rect = null
        for (const sel of p.sels) {
          const r = rectOf(document.querySelector(sel))
          if (r) {
            p.rect = r
            break
          }
        }
      }
      if (grid) {
        const g = grid.getBoundingClientRect()
        const fw = g.width
        let fh = (fw * 9) / 16
        let w = fw
        // short screens: keep the picture within the space under the bar
        const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 64
        const room = vh - nav - 120
        if (fh > room) {
          fh = Math.max(160, room)
          w = (fh * 16) / 9
        }
        fig = {
          x: Math.round(g.right - s.left - w),
          y: Math.round(nav + (vh - nav - fh) / 2 - 18),
          w: Math.round(w),
          h: Math.round(fh),
        }
        stage.style.setProperty('--fig-x', `${fig.x}px`)
        stage.style.setProperty('--fig-y', `${fig.y}px`)
        stage.style.setProperty('--fig-w', `${fig.w}px`)
        stage.style.setProperty('--fig-h', `${fig.h}px`)
      }
    }

    const resize = () => {
      const w = Math.max(1, stage.clientWidth)
      const h = Math.max(1, stage.clientHeight)
      // Phones resize the viewport as the browser bars slide in and out; only a
      // real change (rotation, a different width) should move anything.
      if (mobile && w === vw && Math.abs(h - vh) < 160 && unit > 1) return
      vw = w
      vh = h
      unit = h
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      win = mobile ? phoneWindow(vw, vh) : { x: 0, y: 0, w: vw, h: vh }
      stage.style.setProperty('--win-h', `${win.h}px`)
      Object.assign(media.style, { left: `${win.x}px`, top: `${win.y}px`, width: `${win.w}px`, height: `${win.h}px` })
      canvas.width = Math.round(win.w * dpr)
      canvas.height = Math.round(win.h * dpr)
      sectionHeight = Math.round((plan.total + 1) * unit)
      section.style.height = `${sectionHeight}px`
      sectionTop = section.getBoundingClientRect().top + window.scrollY
      lastClip = ''
      measure()
      dirty = true
      // a new size clears the canvas to black: draw again before it is shown
      if (firstDraw) {
        renderedVh = targetVh
        dirty = render()
      }
    }

    const readScroll = () => {
      const y = window.scrollY
      targetVh = Math.max(0, Math.min(plan.total, (y - sectionTop) / unit))
      onScreen = y + window.innerHeight > sectionTop && y < sectionTop + sectionHeight
      // past the film the rest of the page gets the connection; resume on the way back
      store.setPaused(y > sectionTop + sectionHeight + window.innerHeight)
    }

    // ------------------------------------------------------------ text
    let activeChapter = -2
    const setChapter = (i: number) => {
      if (i === activeChapter) return
      activeChapter = i
      chapters.forEach((el, k) => el.classList.toggle('is-on', k === i))
      marks.forEach((el, k) => {
        el.classList.toggle('is-on', k === i)
        el.classList.toggle('is-past', i >= 0 && k < i)
      })
    }

    let aboutOn = false
    const setAbout = (on: boolean) => {
      if (on === aboutOn) return
      aboutOn = on
      about?.classList.toggle('is-on', on)
      cap?.classList.toggle('is-on', on)
    }

    // ------------------------------------------------------------ playback inside the picture (desktop)
    const setPlayLabel = () => {
      play?.classList.toggle('is-playing', playback.active)
    }
    const stopPlayback = () => {
      if (!playback.active) return
      playback.active = false
      setPlayLabel()
      dirty = true
    }
    const onPlay = () => {
      if (playback.active) {
        stopPlayback()
        return
      }
      if (playback.t < 0 || playback.t >= 0.999) playback.t = 0
      playback.active = true
      setPlayLabel()
      dirty = true
    }
    play?.addEventListener('click', onPlay)

    // ------------------------------------------------------------ render
    let lastHero = -1
    let lastProgress = -1
    let lastFrameOpacity = -1
    const render = (): boolean => {
      const s = sampleAt(plan, targetVh)
      const outro = s.outro
      if (outro <= PLAYABLE) {
        stopPlayback()
        playback.t = -1
      }
      const t = playback.t >= 0 ? playback.t : s.t
      const e = easeInOut(outro)

      // where the picture is drawn and the part of it that shows, in media coordinates
      let img: Rect
      let clip: Rect
      if (mobile) {
        img = cover({ x: 0, y: 0, w: win.w, h: win.h }, ASPECT.mobile)
        clip = { x: 0, y: 0, w: win.w, h: win.h }
      } else {
        const full = { x: 0, y: 0, w: vw, h: vh }
        img = lerpRect(cover(full, ASPECT.desktop), fig, e)
        clip = lerpRect(full, fig, e)
      }
      const whole = clip.x <= 0.5 && clip.y <= 0.5 && clip.w >= win.w - 0.5 && clip.h >= win.h - 0.5
      const clipCss = whole
        ? ''
        : `inset(${clip.y.toFixed(1)}px ${(win.w - clip.x - clip.w).toFixed(1)}px ${(win.h - clip.y - clip.h).toFixed(1)}px ${clip.x.toFixed(1)}px)`
      if (clipCss !== lastClip) {
        media.style.clipPath = clipCss
        lastClip = clipCss
      }

      // the frame for this scroll position, or the nearest one that is ready
      const f = Math.round(t * (FILM.frames - 1))
      if (f !== focused) {
        store.focus(f, focused < 0 ? 1 : f - focused)
        focused = f
      }
      const idx = store.nearest(f)
      const bmp = idx >= 0 ? store.bitmap(idx) : null
      if (bmp) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = '#f4f3ef'
        ctx.fillRect(0, 0, win.w, win.h)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bmp, img.x, img.y, img.w, img.h)
        if (!firstDraw) {
          firstDraw = true
          stage.classList.add('is-ready')
        }
        if (idx !== lastIdx) {
          lastBmp = bmp
          lastIdx = idx
          const wait = SAMPLE_MS - (performance.now() - sampledAt)
          if (wait <= 0) takeSample()
          else if (!sampleTimer) sampleTimer = window.setTimeout(takeSample, wait)
        }
      }

      // the picture frame's crop marks come in as it settles
      if (frame) {
        const o = clamp01((e - 0.55) / 0.4)
        if (o !== lastFrameOpacity) {
          lastFrameOpacity = o
          frame.style.opacity = o.toFixed(3)
          frame.style.visibility = o > 0 ? '' : 'hidden'
        }
        if (o > 0) {
          frame.style.transform = `translate3d(${clip.x.toFixed(1)}px, ${clip.y.toFixed(1)}px, 0)`
          frame.style.width = `${clip.w.toFixed(1)}px`
          frame.style.height = `${clip.h.toFixed(1)}px`
        }
      }

      // the part of the story this stretch of film goes with
      let ch = -1
      if (mobile) {
        // the words sit under the picture, so one part stays until the next takes over
        CHAPTERS.forEach((c, i) => {
          if (t >= c.at[0]) ch = i
        })
      } else if (outro < 0.02 && !playback.active && s.hero >= 1) {
        CHAPTERS.forEach((c, i) => {
          if (t >= c.at[0] && t <= c.at[1]) ch = i
        })
      }

      // the opening words: over the picture they clear as soon as the reader
      // scrolls; under it they stay until the first part takes their place
      const hs = mobile ? (ch >= 0 ? 1 : 0) : smoothstep(clamp01(targetVh / Math.max(0.2, plan.hero + 0.15)))
      if (hs !== lastHero) {
        lastHero = hs
        if (mobile) hero.classList.toggle('is-off', hs >= 1)
        else {
          hero.style.opacity = (1 - hs).toFixed(3)
          hero.style.transform = hs ? `translate3d(0, ${(-hs * 28).toFixed(1)}px, 0)` : ''
        }
      }

      setChapter(ch)
      if (ruler) ruler.classList.toggle('is-off', outro > 0.05)

      // progress along the ruler
      if (t !== lastProgress) {
        lastProgress = t
        progress.style.transform = `scaleX(${t.toFixed(4)})`
        if (tc) {
          const text = timecode(t * FILM_SECONDS)
          if (text !== lastTc) {
            tc.textContent = text
            lastTc = text
          }
        }
        stage.classList.toggle('is-started', t > 0.004)
      }

      setAbout(!mobile && outro > PLAYABLE)

      // every overlay takes ink or white from the picture under it
      const imgOnStage = { x: img.x + win.x, y: img.y + win.y, w: img.w, h: img.h }
      const clipOnStage = { x: clip.x + win.x, y: clip.y + win.y, w: clip.w, h: clip.h }
      for (const p of probes) {
        if (!p.rect) continue
        const tone = toneFor(sampler.average(p.rect, imgOnStage, clipOnStage), p.tone)
        if (tone !== p.tone) {
          p.tone = tone
          p.el.dataset.tone = tone
        }
      }
      if (sampler.hasFrame && waitTimer) {
        showWords()
        waitTimer = 0
      }
      // the navigation bar too, one part at a time, while the stage is pinned under it
      const pinned = targetVh < plan.total
      const prev = getFilmNav()
      const patch: Partial<Record<'brand' | 'links' | 'time', Tone>> = {}
      for (const p of navProbes) {
        if (!p.rect || !pinned) continue
        patch[p.key] = toneFor(sampler.average(p.rect, imgOnStage, clipOnStage), prev[p.key])
      }
      setFilmNav(patch)

      // the words over the picture: ink above the waterline, white below it
      const now = performance.now()
      const dt = Math.min(0.1, (now - lastLines) / 1000)
      lastLines = now
      let moving = false
      for (const l of lines) {
        const live = l.group < 0 ? hs < 1 : l.group === activeChapter
        if (!live) {
          l.live = false
          continue
        }
        const fresh = !l.live || snapLines
        l.live = true
        if (!sampler.hasFrame) continue
        l.aim(sampler, imgOnStage, clipOnStage)
        if (l.step(dt, fresh)) moving = true
      }
      if (sampler.hasFrame) snapLines = false
      return moving
    }

    const updateBuffer = () => {
      if (bufferDone) return
      const share = store.bufferedShare()
      if (buffered) buffered.style.transform = `scaleX(${Math.min(1, share).toFixed(3)})`
      if (share >= 0.999) {
        bufferDone = true
        stage.classList.add('is-buffered')
      }
    }

    // ------------------------------------------------------------ loop
    let lastT = performance.now()
    const loop = (now: number) => {
      if (!alive) return
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000))
      lastT = now
      if (playback.active) {
        playback.t = Math.min(1, playback.t + dt / FILM_SECONDS)
        if (playback.t >= 1) stopPlayback()
        dirty = true
      }
      if (onScreen && (dirty || targetVh !== renderedVh)) {
        renderedVh = targetVh
        // another frame while the words are still changing colour
        dirty = render()
      }
      if (bufferDirty) {
        bufferDirty = false
        updateBuffer()
      }
      raf = requestAnimationFrame(loop)
    }

    // ------------------------------------------------------------ ruler: jump to a part of the film
    const onMark = (ev: Event) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-mark]')
      if (!btn) return
      const c = CHAPTERS[Number(btn.dataset.mark)]
      const top = sectionTop + vhAt(plan, c.at[0] + 0.012) * unit
      window.scrollTo({ top: Math.round(top), behavior: 'smooth' })
    }
    ruler?.addEventListener('click', onMark)

    // handled on the next frame, so a size change never feeds back into the same layout pass
    let roFrame = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(roFrame)
      roFrame = requestAnimationFrame(() => {
        resize()
        readScroll()
      })
    })
    ro.observe(stage)
    resize()
    readScroll()

    // the page above can change height (fonts, images): keep the section's top current
    let layoutTimer = 0
    const onLayout = () => {
      window.clearTimeout(layoutTimer)
      layoutTimer = window.setTimeout(() => {
        sectionTop = section.getBoundingClientRect().top + window.scrollY
        measure()
        readScroll()
        dirty = true
      }, 120)
    }
    window.addEventListener('resize', onLayout)
    document.fonts?.addEventListener('loadingdone', onLayout)
    window.addEventListener('scroll', readScroll, { passive: true })

    raf = requestAnimationFrame(loop)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      cancelAnimationFrame(roFrame)
      window.clearTimeout(sampleTimer)
      window.clearTimeout(layoutTimer)
      window.clearTimeout(waitTimer)
      words.classList.remove('is-waiting')
      store.stop()
      ro.disconnect()
      window.removeEventListener('scroll', readScroll)
      window.removeEventListener('resize', onLayout)
      document.fonts?.removeEventListener('loadingdone', onLayout)
      poster.removeEventListener('load', samplePoster)
      ruler?.removeEventListener('click', onMark)
      play?.removeEventListener('click', onPlay)
      section.style.height = ''
      resetFilmNav()
    }
  }, [mobile, profile, plan])

  const total = timecode(FILM_SECONDS)
  // on landscape screens the words sit over the picture and are drawn twice
  const twice = mobile ? '' : ' duo'
  const duo = mobile ? undefined : ''
  const sectionHeight = mobile
    ? `calc(${(plan.total + 1).toFixed(3)} * 100svh)`
    : `calc(${(plan.total + 1).toFixed(3)} * 100vh)`

  return (
    <section
      ref={sectionRef}
      className={`film film--${profile}`}
      data-film-section
      style={{ height: sectionHeight }}
      aria-labelledby="film-title"
    >
      <div ref={stageRef} className="film__stage">
        <div className="film__media" data-media>
          <picture>
            <source type="image/avif" srcSet={frameUrl(profile, 0)} />
            <img
              className="film__poster"
              data-poster
              src={posterUrl(profile)}
              alt=""
              aria-hidden="true"
              decoding="async"
              {...{ fetchpriority: 'high' }}
            />
          </picture>
          <canvas ref={canvasRef} className="film__canvas" aria-hidden="true" />
          {mobile ? (
            <div className="film__bar" aria-hidden="true">
              <span className="film__bar-fill" data-progress />
            </div>
          ) : null}
        </div>

        {mobile ? null : (
          <>
            <div className="film__grid wrap" aria-hidden="true">
              <span data-grid />
            </div>
            <div className="film__frame" data-frame aria-hidden="true">
              <span className="crop" />
            </div>
          </>
        )}

        <div className="film__words wrap" data-words>
          <div className="film__hero" data-hero>
            <h1 className={`film__name${twice}`} id="film-title" data-duo={duo}>
              <Twice on={!mobile}>
                Ruairí <br />
                O’Flaherty
              </Twice>
            </h1>
            <p className={`film__lead${twice}`} data-duo={duo}>
              <Twice on={!mobile}>
                {HERO.lead[0]} <br />
                {HERO.lead[1]}
              </Twice>
            </p>
          </div>
          {CHAPTERS.map((c) => (
            <div key={c.id} className="film__ch" data-chapter={c.id} aria-hidden="true">
              <p className={`film__ch-label${twice}`} data-duo={duo}>
                <Twice on={!mobile}>
                  <span className="num">{c.index}</span>
                  {c.label}
                </Twice>
              </p>
              <p className={`film__ch-title${twice}`} data-duo={duo}>
                <Twice on={!mobile}>{c.title}</Twice>
              </p>
              <p className={`film__ch-body${twice}`} data-duo={duo}>
                <Twice on={!mobile}>{c.body}</Twice>
              </p>
            </div>
          ))}
        </div>

        {mobile ? null : (
          <div className="film__ruler" data-ruler>
            <div className="film__ruler-in wrap">
              <ol className="film__marks">
                {CHAPTERS.map((c, i) => (
                  <li key={c.id} style={{ left: `${(c.at[0] * 100).toFixed(2)}%` }}>
                    <button
                      type="button"
                      className="film__mark"
                      data-mark={i}
                      data-probe
                      aria-label={`Go to ${c.label}: ${c.title}`}
                    >
                      <span className="num">{c.index}</span>
                      {c.label}
                    </button>
                  </li>
                ))}
              </ol>
              <div
                className="film__line"
                data-probe
                aria-hidden="true"
                style={{ ['--sec' as string]: `${(100 / FILM_SECONDS).toFixed(4)}%` }}
              >
                <span className="film__buffered" data-buffered />
                <span className="film__progress" data-progress />
              </div>
              <p className="film__tc num" aria-hidden="true" data-probe>
                <span className="film__hint">Scroll to play</span>
                <span className="film__time">
                  <span data-tc>00:00.0</span> / {total}
                </span>
              </p>
            </div>
          </div>
        )}

        {mobile ? null : (
          <>
            <div className="film__about wrap" data-about aria-hidden="true">
              <div className="film__about-in">
                <p className="film__about-label">About</p>
                <p className="film__about-text">{ABOUT.text}</p>
                <dl className="spec">
                  {ABOUT.facts.map(([k, v]) => (
                    <div key={k} className="spec__row">
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
            <div className="film__cap" data-cap>
              <span>{FILM.caption}</span>
              <button type="button" className="film__play" data-play>
                <Play className="film__play-on" />
                <Pause className="film__play-off" />
                <span className="film__play-on">Play the film</span>
                <span className="film__play-off">Pause</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* What the film says, for screen readers */}
      <div className="sr-only">
        {CHAPTERS.map((c) => (
          <section key={c.id} aria-label={c.label}>
            <h2>{c.title}</h2>
            <p>{c.body}</p>
          </section>
        ))}
        {mobile ? null : (
          <section aria-label="About">
            <h2>About</h2>
            <p>{ABOUT.text}</p>
            <dl>
              {ABOUT.facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </section>
  )
}
