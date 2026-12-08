import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { FILM_DRAWING_ANCHORS, FILM_HEIGHT, FILM_WATERLINE_0, FILM_WIDTH } from '../../content/film'
import { MOBILE_FRAME_H, MOBILE_FRAME_W, MOBILE_WINDOW_W, mobileCropX } from '../../content/filmMobile'
import { FRAMES_PER_TICK, FRAME_COUNT, FrameStore, fallbackUrl, frameUrl, type FilmProfile } from './frames'
import { lumaAt, toneFor, type Tone } from './luma'
import { getFilmNav, resetFilmNav, setFilmNav } from './navTone'
import { scrollToY } from './scroll'
import { ABOUT_FACTS, ABOUT_TEXT, FILM_CREDIT, HERO_EYEBROW, HERO_LEAD, HERO_PLACE } from './copy'
import {
  CALLOUTS,
  CHAPTERS,
  DEPTH_END_FRAME,
  DEPTH_MAX_M,
  DEPTH_START_FRAME,
  DRAWING_FRAMES,
  FILM_FPS,
  FILM_VH,
  LAYER_RAMP,
  LAYER_START_FRAME,
  LAYER_TOTAL,
  MOBILE_TOTAL_VH,
  TEXT_BLOCKS,
  TOTAL_VH,
  chapterAt,
  sampleAtVh,
  vhForFrame,
} from './timeline'

gsap.registerPlugin(SplitText)

const LAST_TICK = (FRAME_COUNT - 1) / FRAMES_PER_TICK
/** Phone nav bar height: callouts above this line fade out. */
const NAV_CLEAR_PX = 46
/** Outro progress past which About is shown and the film can be played. */
const PLAYABLE = 0.84
const DEPTH_PX_PER_M = 26
const PAPER_LUMA = 244
/** Scroll (in viewport heights) over which the hero clears. */
const HERO_EXIT_VH = 0.42

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
})
const scaleRect = (r: Rect, k: number, ox: number, oy: number): Rect => ({
  x: ox + (r.x - ox) * k,
  y: oy + (r.y - oy) * k,
  w: r.w * k,
  h: r.h * k,
})
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smoothstep = (t: number) => t * t * (3 - 2 * t)
const fmtTime = (s: number) => `00:${s.toFixed(1).padStart(4, '0')}`

/**
 * Cover-fit, but on screens narrower than the film the crop leans right: the
 * left of every shot is empty paper or water, while the drawing's labels sit
 * near the right edge. Matches object-position on the desktop poster.
 */
const CROP_BIAS_X = 0.7
function cover(w: number, h: number) {
  const s = Math.max(w / FILM_WIDTH, h / FILM_HEIGHT)
  return { x: (w - FILM_WIDTH * s) * CROP_BIAS_X, y: (h - FILM_HEIGHT * s) / 2, w: FILM_WIDTH * s, h: FILM_HEIGHT * s }
}

/** Where the film comes to rest beside the About text (desktop). */
function figureRect(w: number, h: number): Rect {
  const gutter = Math.min(108, Math.max(22, w * 0.056)) // matches --gutter in home.css
  const fw = Math.round(w * 0.46)
  const fh = Math.round((fw * 9) / 16)
  return { x: Math.round(w - fw - gutter), y: Math.round((h - fh) / 2 - h * 0.03), w: fw, h: fh }
}

/**
 * The phone window: edge to edge across the top, as tall as 4:5 allows while
 * leaving room for the words underneath. Shorter screens trim a little off the
 * top and bottom of the picture rather than narrowing it.
 */
function phoneWindow(w: number, h: number): Rect {
  // very short screens keep at least half the height for the words
  const wh = Math.round(Math.min(w * 1.25, Math.max(Math.min(w * 0.9, h * 0.5), h - 236)))
  return { x: 0, y: 0, w, h: wh }
}

/** Cover-fit of the stored phone frame (504x630) inside the window, window coordinates. */
function phoneCover(win: Rect): Rect {
  const s = Math.max(win.w / MOBILE_FRAME_W, win.h / MOBILE_FRAME_H)
  const w = MOBILE_FRAME_W * s
  const h = MOBILE_FRAME_H * s
  return { x: (win.w - w) / 2, y: (win.h - h) / 2, w, h }
}

/** First tick each balloon exists on, which is when its label is typed. */
const CALLOUT_APPEAR: Record<string, number> = Object.fromEntries(
  CALLOUTS.map((c) => [c.key, Math.min(...Object.keys(FILM_DRAWING_ANCHORS[c.key]).map(Number))]),
)

function anchorAt(key: string, tick: number): [number, number] | null {
  const table = FILM_DRAWING_ANCHORS[key]
  const keys = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b)
  if (!keys.length) return null
  if (tick <= keys[0]) return table[keys[0]]
  if (tick >= keys[keys.length - 1]) return table[keys[keys.length - 1]]
  let lo = keys[0]
  let hi = keys[keys.length - 1]
  for (const k of keys) {
    if (k <= tick) lo = k
    if (k >= tick) {
      hi = k
      break
    }
  }
  if (lo === hi) return table[lo]
  const t = (tick - lo) / (hi - lo)
  return [lerp(table[lo][0], table[hi][0], t), lerp(table[lo][1], table[hi][1], t)]
}

/** Skip the in-between frames when the connection is slow or the reader has asked to save data. */
function fullRateAllowed(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (!c) return true
  if (c.saveData) return false
  return !['slow-2g', '2g', '3g'].includes(c.effectiveType ?? '')
}

export function FilmStage({ profile, onUnsupported }: { profile: FilmProfile; onUnsupported?: () => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mobile = profile === 'mobile'
  const unsupportedRef = useRef(onUnsupported)
  unsupportedRef.current = onUnsupported

  useLayoutEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!section || !stage || !canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const totalVh = mobile ? MOBILE_TOTAL_VH : TOTAL_VH
    const q = <T extends Element = HTMLElement>(sel: string, root: ParentNode = stage) =>
      root.querySelector(sel) as T | null
    const must = <T extends Element = HTMLElement>(sel: string, root: ParentNode = stage) =>
      root.querySelector(sel) as T
    const qa = <T extends Element = HTMLElement>(sel: string, root: ParentNode = stage) =>
      Array.from(root.querySelectorAll<T>(sel)) as T[]

    const media = must('[data-media]')
    const poster = must<HTMLImageElement>('[data-poster]')
    const horizon = must('[data-horizon]')
    const hero = must('[data-hero]')
    const heroInner = must('[data-hero-inner]')
    const heroTop = must('[data-hero-top]')
    const heroBottom = must('[data-hero-bottom]')
    const heroTitle = must('[data-hero-title]')
    const heroEyebrow = must('[data-hero-eyebrow]')
    const heroLead = must('[data-hero-lead]')
    const blocks = qa('[data-block]')
    const callouts = qa('[data-callout]')
    const hud = must('[data-hud]')
    const hudInner = must('[data-hud-inner]')
    const railTicks = qa('[data-rail-tick]')
    const figIndex = must('[data-fig-index]')
    const figText = must('[data-fig-text]')
    const tcNow = must('[data-tc]')
    const loader = must('[data-load]')
    const loadBar = must('[data-load-bar]')
    const loadPct = must('[data-load-pct]')
    const depthBox = must('[data-depth]')
    const depthValue = must('[data-depth-value]')
    const depthRuler = q('[data-depth-ruler]')
    const layerBox = must('[data-layer]')
    const layerValue = must('[data-layer-value]')
    const layerFill = q('[data-layer-fill]')
    const figFrame = q('[data-figure-frame]')
    const about = q('[data-about]')
    const outroCap = q('[data-outro-cap]')
    const replay = q<HTMLButtonElement>('[data-replay]')
    const replayLabel = q('[data-replay-label]')
    const adaptive = qa('[data-adapt]')

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let vw = 1
    let vh = 1
    let unit = 1 // one "viewport height" of scroll, in px
    let dpr = 1
    let wlY = 0 // waterline of the first frame, stage coordinates
    let mr: Rect = { x: 0, y: 0, w: 1, h: 1 } // where the picture is drawn, stage coordinates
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
    let loaderDirty = true

    /** Opening: the horizon is drawn, then the picture opens out from it. */
    const intro = { open: 1, scale: 1 }
    const playback = { active: false, tick: 0 }

    resetFilmNav()

    // ------------------------------------------------------------ frames
    let decodeErrors = 0
    // Tablets and phones held sideways get the 1080p desktop film; keep fewer
    // decoded frames there (each is about 8 MB) so iOS does not reload the tab.
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const store = new FrameStore((i) => frameUrl(profile, i), FRAME_COUNT, (i) => {
      loaderDirty = true
      if (Math.abs(i - focused) <= 64) dirty = true
    }, {
      fetchConcurrency: mobile ? 6 : 8,
      decodeConcurrency: mobile ? 3 : 4,
      // 1080p frames are 8 MB each once decoded; enough for the window, no more
      cacheSize: mobile ? 72 : coarse ? 24 : 52,
      ahead: mobile ? 44 : coarse ? 14 : 36,
      fullRate: fullRateAllowed(),
      onDecodeError: () => {
        decodeErrors++
        // nothing has ever decoded: this browser cannot show the film, so fall back to the stills
        if (!firstDraw && decodeErrors >= 2) unsupportedRef.current?.()
      },
    })
    store.start()
    store.focus(0, 1)

    // ------------------------------------------------------------ geometry
    type Probe = { el: HTMLElement; rect: Rect; tone?: Tone }
    let probes: Probe[] = []
    const measureProbes = () => {
      const s = stage.getBoundingClientRect()
      probes = adaptive.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          el,
          rect: { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height },
          tone: el.dataset.tone as Tone | undefined,
        }
      })
    }

    const resize = () => {
      const w = Math.max(1, stage.clientWidth)
      const h = Math.max(1, stage.clientHeight)
      // Phones resize the viewport as the browser bars slide in and out; only a real
      // change (rotation, a different width) should move anything.
      if (mobile && w === vw && Math.abs(h - vh) < 160 && unit > 1) return
      vw = w
      vh = h
      unit = h
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (mobile) {
        mr = phoneWindow(vw, vh)
        const pc = phoneCover(mr)
        wlY = mr.y + pc.y + FILM_WATERLINE_0 * pc.h
        const k = pc.w / MOBILE_WINDOW_W
        stage.style.setProperty('--rh-callout-gap', `${(15 * k).toFixed(1)}px`)
        stage.style.setProperty('--win-h', `${mr.h}px`)
      } else {
        mr = { x: 0, y: 0, w: vw, h: vh }
        const c = cover(vw, vh)
        const s = c.w / FILM_WIDTH
        wlY = c.y + FILM_WATERLINE_0 * FILM_HEIGHT * s
        stage.style.setProperty('--rh-callout-gap', `${(15 * s).toFixed(1)}px`)
        stage.style.setProperty('--rh-balloon', `${(8.4 * s).toFixed(1)}px`)
        const f = figureRect(vw, vh)
        stage.style.setProperty('--rh-fig-x', `${f.x}px`)
        stage.style.setProperty('--rh-fig-y', `${f.y}px`)
        stage.style.setProperty('--rh-fig-w', `${f.w}px`)
        stage.style.setProperty('--rh-fig-h', `${f.h}px`)
      }
      stage.style.setProperty('--rh-wl', `${Math.round(wlY)}px`)
      Object.assign(media.style, { left: `${mr.x}px`, top: `${mr.y}px`, width: `${mr.w}px`, height: `${mr.h}px` })
      canvas.width = Math.round(mr.w * dpr)
      canvas.height = Math.round(mr.h * dpr)
      sectionHeight = Math.round((totalVh + 1) * unit)
      section.style.height = `${sectionHeight}px`
      sectionTop = section.getBoundingClientRect().top + window.scrollY
      lastClip = ''
      measureProbes()
      dirty = true
    }

    const readScroll = () => {
      const y = window.scrollY
      targetVh = Math.max(0, Math.min(totalVh, (y - sectionTop) / unit))
      onScreen = y + window.innerHeight > sectionTop && y < sectionTop + sectionHeight
      // past the film the rest of the page gets the connection; resume on the way back
      store.setPaused(y > sectionTop + sectionHeight + window.innerHeight)
    }

    // ------------------------------------------------------------ chapter text
    type BlockParts = { el: HTMLElement; items: Element[] }
    let blockParts: BlockParts[] = []
    let activeBlock = -1
    let prevTick = 0
    const showBlock = (i: number, dir: number) => {
      const p = blockParts[i]
      if (!p) return
      gsap.set(p.el, { autoAlpha: 1 })
      gsap.fromTo(
        p.items,
        { yPercent: dir > 0 ? 110 : -110 },
        { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07, overwrite: true },
      )
    }
    const hideBlock = (i: number, dir: number) => {
      const p = blockParts[i]
      if (!p) return
      gsap.to(p.items, {
        yPercent: dir > 0 ? -110 : 110,
        duration: 0.5,
        ease: 'power3.in',
        stagger: 0.03,
        overwrite: true,
        onComplete: () => {
          gsap.set(p.el, { autoAlpha: 0 })
        },
      })
    }
    const setBlock = (i: number, tick: number) => {
      if (i === activeBlock) return
      if (activeBlock >= 0) hideBlock(activeBlock, tick > TEXT_BLOCKS[activeBlock].to ? 1 : -1)
      if (i >= 0) showBlock(i, prevTick <= TEXT_BLOCKS[i].from + 0.5 ? 1 : -1)
      activeBlock = i
    }

    // ------------------------------------------------------------ callouts
    const calloutOn = callouts.map(() => false)
    let calloutChars: Element[][] = callouts.map(() => [])
    const typeIn = (i: number) => {
      const el = callouts[i]
      const num = must('[data-callout-num]', el)
      gsap.set(el, { visibility: 'visible' })
      gsap.fromTo(
        num,
        { scale: 0.3, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2.4)', overwrite: true },
      )
      const chars = calloutChars[i]
      if (chars.length) {
        gsap.fromTo(
          chars,
          { opacity: 0 },
          { opacity: 1, duration: 0.01, ease: 'none', stagger: 0.032, delay: 0.14, overwrite: true },
        )
      }
    }
    const typeOut = (i: number) => {
      const el = callouts[i]
      const num = must('[data-callout-num]', el)
      gsap.to([num, ...calloutChars[i]], {
        opacity: 0,
        duration: 0.22,
        ease: 'power2.out',
        overwrite: true,
        onComplete: () => {
          if (!calloutOn[i]) gsap.set(el, { visibility: 'hidden' })
        },
      })
    }

    // ------------------------------------------------------------ about (desktop)
    let aboutShown = false
    let aboutLines: Element[] = []
    const showAbout = (on: boolean) => {
      if (!about || !outroCap) return
      aboutShown = on
      const facts = qa('[data-about-fact]', about)
      const label = must('[data-about-label]', about)
      if (on) {
        gsap.set([about, outroCap], { autoAlpha: 1 })
        gsap.fromTo(label, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', overwrite: true })
        gsap.fromTo(
          aboutLines,
          { yPercent: 110 },
          { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.05, overwrite: true },
        )
        gsap.fromTo(
          facts,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07, delay: 0.35, overwrite: true },
        )
        gsap.fromTo(
          outroCap,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', delay: 0.3, overwrite: 'auto' },
        )
      } else {
        gsap.to(label, { opacity: 0, duration: 0.3, overwrite: true })
        gsap.to(aboutLines, { yPercent: 110, duration: 0.45, ease: 'power3.in', stagger: 0.02, overwrite: true })
        gsap.to(facts, { opacity: 0, y: 10, duration: 0.3, overwrite: true })
        gsap.to(outroCap, {
          opacity: 0,
          duration: 0.3,
          overwrite: 'auto',
          onComplete: () => {
            if (!aboutShown) gsap.set([about, outroCap], { autoAlpha: 0 })
          },
        })
      }
    }

    // ------------------------------------------------------------ split text
    let splits: SplitText[] = []
    let heroChars: Element[] = []
    let heroLeadLines: Element[] = []
    let introDone = false

    const buildSplits = () => {
      splits.forEach((s) => s.revert())
      splits = []
      const lines = (el: Element) => {
        const s = new SplitText(el, { type: 'lines', mask: 'lines', linesClass: 'rh-line' })
        splits.push(s)
        return s.lines
      }
      blockParts = blocks.map((el) => ({
        el,
        items: [
          must('[data-block-label] > span', el),
          ...lines(must('[data-block-title]', el)),
          ...lines(must('[data-block-body]', el)),
        ],
      }))
      calloutChars = callouts.map((el) => {
        const s = new SplitText(must('[data-callout-text]', el), { type: 'chars' })
        splits.push(s)
        return s.chars
      })
      if (about) aboutLines = lines(must('[data-about-lead]', about))
      const ht = new SplitText(heroTitle, { type: 'lines,chars', linesClass: 'rh-line' })
      splits.push(ht)
      heroChars = ht.chars
      heroLeadLines = lines(heroLead)

      // Put everything back where the scroll position says it should be.
      blockParts.forEach((p, i) => {
        gsap.set(p.items, { yPercent: i === activeBlock ? 0 : 110 })
        gsap.set(p.el, { autoAlpha: i === activeBlock ? 1 : 0 })
      })
      if (aboutLines.length) gsap.set(aboutLines, { yPercent: aboutShown ? 0 : 110 })
      if (introDone) gsap.set([...heroChars, ...heroLeadLines], { yPercent: 0 })
      calloutOn.forEach((on, i) => gsap.set(calloutChars[i], { opacity: on ? 1 : 0 }))
    }

    // ------------------------------------------------------------ chapter caption
    let activeChapter = -1
    const setChapter = (i: number) => {
      if (i === activeChapter) return
      const first = activeChapter === -1
      activeChapter = i
      railTicks.forEach((t, k) => {
        t.classList.toggle('is-active', k === i)
        t.classList.toggle('is-past', k < i)
        if (k === i) t.setAttribute('aria-current', 'step')
        else t.removeAttribute('aria-current')
      })
      const ch = CHAPTERS[i]
      if (first) {
        figIndex.textContent = ch.id === 'intro' ? 'Dublin' : ch.rail
        figText.textContent = ch.figure
        return
      }
      gsap.killTweensOf([figIndex, figText])
      gsap
        .timeline()
        .to([figIndex, figText], { yPercent: -115, duration: 0.32, ease: 'power3.in', stagger: 0.04 })
        .add(() => {
          figIndex.textContent = ch.id === 'intro' ? 'Dublin' : ch.rail
          figText.textContent = ch.figure
        })
        .fromTo([figIndex, figText], { yPercent: 115 }, { yPercent: 0, duration: 0.75, ease: 'expo.out', stagger: 0.05 })
    }

    // ------------------------------------------------------------ playback inside the figure (desktop)
    const setReplayLabel = () => {
      if (!replay || !replayLabel) return
      replayLabel.textContent = playback.active ? 'Pause the film' : 'Play the film'
      replay.setAttribute('aria-pressed', playback.active ? 'true' : 'false')
    }
    const stopPlayback = () => {
      if (!playback.active) return
      playback.active = false
      setReplayLabel()
      dirty = true
    }
    const onReplay = () => {
      if (playback.active) {
        stopPlayback()
        return
      }
      if (playback.tick >= LAST_TICK - 0.5) playback.tick = 0
      playback.active = true
      setReplayLabel()
      dirty = true
    }
    replay?.addEventListener('click', onReplay)

    // ------------------------------------------------------------ render
    let depthOn = false
    let layerOn = false
    let gaugeAttr = ''
    const render = () => {
      const sample = sampleAtVh(Math.min(targetVh, mobile ? FILM_VH : totalVh))
      const outro = mobile ? 0 : sample.outro
      // the play button shows once the film is a figure beside About (outro > PLAYABLE)
      if (outro <= PLAYABLE) {
        stopPlayback()
        playback.tick = 0
      }
      const tick = playback.active || (outro > PLAYABLE && playback.tick > 0) ? playback.tick : sample.frame
      const e = easeInOutCubic(outro)

      // picture and window, in the media element's own coordinates
      let img: Rect
      let clip: Rect
      if (mobile) {
        img = phoneCover(mr)
        clip = { x: 0, y: 0, w: mr.w, h: mr.h }
      } else {
        const fr = figureRect(vw, vh)
        img = lerpRect(cover(vw, vh), fr, e)
        clip = lerpRect({ x: 0, y: 0, w: vw, h: vh }, fr, e)
      }
      const wlLocal = wlY - mr.y
      if (intro.scale !== 1) img = scaleRect(img, intro.scale, mr.w / 2, wlLocal)
      if (intro.open < 1) {
        const top = wlLocal * (1 - intro.open)
        const bottom = wlLocal + (mr.h - wlLocal) * intro.open
        const y0 = Math.max(clip.y, top)
        const y1 = Math.min(clip.y + clip.h, bottom)
        clip = { x: clip.x, y: y0, w: clip.w, h: Math.max(0, y1 - y0) }
      }

      const full = clip.x <= 0.5 && clip.y <= 0.5 && clip.w >= mr.w - 0.5 && clip.h >= mr.h - 0.5
      const clipCss = full
        ? ''
        : `inset(${clip.y.toFixed(1)}px ${(mr.w - clip.x - clip.w).toFixed(1)}px ${(mr.h - clip.y - clip.h).toFixed(1)}px ${clip.x.toFixed(1)}px)`
      if (clipCss !== lastClip) {
        media.style.clipPath = clipCss
        lastClip = clipCss
      }
      if (!firstDraw) {
        poster.style.transformOrigin = `50% ${wlLocal.toFixed(1)}px`
        poster.style.transform = intro.scale !== 1 ? `scale(${intro.scale})` : ''
      }

      // the frame: the exact one for this scroll position, drawn as it is
      const f48 = Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(tick * FRAMES_PER_TICK)))
      if (f48 !== focused) {
        store.focus(f48, focused < 0 ? 1 : f48 - focused)
        focused = f48
      }
      const idx = store.nearest(f48)
      const bmp = idx >= 0 ? store.bitmap(idx) : null
      // On a slow connection the picture can be a nearby frame rather than the
      // exact one; labels, text colour and the phone crop follow what is shown.
      const shownF = bmp ? idx : f48
      const shown = shownF / FRAMES_PER_TICK
      if (bmp) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = '#f5f4ef'
        ctx.fillRect(0, 0, mr.w, mr.h)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bmp, img.x, img.y, img.w, img.h)
        if (!firstDraw) {
          firstDraw = true
          stage.classList.add('is-ready')
          poster.style.transform = ''
        }
      }

      // stage-coordinate mapping from the picture back into the film's own pixels
      const sx = img.w / (mobile ? MOBILE_WINDOW_W : FILM_WIDTH)
      const sy = img.h / FILM_HEIGHT
      const cropX = mobile ? mobileCropX(shownF) : 0
      const toStageX = (fx: number) => mr.x + img.x + (fx - cropX) * sx
      const toStageY = (fy: number) => mr.y + img.y + fy * sy
      const screenLuma = (x: number, y: number) => {
        const lx = x - mr.x
        const ly = y - mr.y
        if (lx < clip.x || ly < clip.y || lx > clip.x + clip.w || ly > clip.y + clip.h) return PAPER_LUMA
        return lumaAt(shown, cropX + (lx - img.x) / sx, (ly - img.y) / sy)
      }

      // a hairline frames the picture as it becomes a figure
      if (figFrame) {
        const frameOpacity = clamp01((e - 0.2) / 0.5)
        figFrame.style.opacity = frameOpacity.toFixed(3)
        if (frameOpacity > 0) {
          figFrame.style.transform = `translate3d(${clip.x.toFixed(1)}px, ${clip.y.toFixed(1)}px, 0)`
          figFrame.style.width = `${clip.w.toFixed(1)}px`
          figFrame.style.height = `${clip.h.toFixed(1)}px`
        }
      }

      // the hero clears as soon as the reader scrolls
      const h = clamp01(targetVh / HERO_EXIT_VH)
      const hs = smoothstep(h)
      hero.style.opacity = (1 - hs).toFixed(3)
      heroTop.style.transform = `translate3d(0, ${(-hs * (mobile ? 40 : 70)).toFixed(1)}px, 0)`
      heroBottom.style.transform = `translate3d(0, ${(hs * (mobile ? -20 : 46)).toFixed(1)}px, 0)`
      hero.style.visibility = h >= 1 ? 'hidden' : ''

      // chapter text
      let blockIdx = -1
      if (outro < 0.02 && !playback.active) {
        TEXT_BLOCKS.forEach((b, i) => {
          if (tick >= b.from && tick <= b.to) blockIdx = i
        })
      }
      setBlock(blockIdx, tick)
      prevTick = tick

      // balloons on the drawing get their numbers and part names
      callouts.forEach((el, i) => {
        const key = CALLOUTS[i].key
        const [f0, f1] = CALLOUTS[i].fade
        const want = outro === 0 && !playback.active && shown >= CALLOUT_APPEAR[key] - 0.2 && shown < f1
        if (want !== calloutOn[i]) {
          calloutOn[i] = want
          if (want) typeIn(i)
          else typeOut(i)
        }
        if (!want) return
        const pos = anchorAt(key, shown)
        if (!pos) return
        const fade = 1 - clamp01((shown - f0) / (f1 - f0))
        const cy = toStageY(pos[1])
        // on phones the bar runs across the top of the picture: a label that
        // reaches it gives way rather than sitting on top of Menu
        const clear = mobile ? clamp01((cy - NAV_CLEAR_PX) / 16) : 1
        el.style.opacity = (fade * clear).toFixed(3)
        el.style.transform = `translate3d(${toStageX(pos[0]).toFixed(1)}px, ${cy.toFixed(1)}px, 0)`
      })

      // instruments
      setChapter(chapterAt(tick))
      const hudFade = 1 - clamp01(outro / 0.22)
      hud.style.opacity = hudFade.toFixed(3)
      hud.style.visibility = hudFade <= 0 ? 'hidden' : ''
      const tc = fmtTime(tick / FILM_FPS)
      if (tc !== lastTc) {
        tcNow.textContent = tc
        lastTc = tc
      }
      const wantDepth = tick > DEPTH_START_FRAME - 6 && tick < LAYER_START_FRAME && outro < 0.02 && !playback.active
      if (wantDepth !== depthOn) {
        depthOn = wantDepth
        depthBox.classList.toggle('is-on', wantDepth)
      }
      if (wantDepth) {
        const d = clamp01((tick - DEPTH_START_FRAME) / (DEPTH_END_FRAME - DEPTH_START_FRAME)) * DEPTH_MAX_M
        depthValue.textContent = `${d.toFixed(1).padStart(4, '0')} m`
        if (depthRuler) depthRuler.style.transform = `translate3d(0, ${(-d * DEPTH_PX_PER_M).toFixed(1)}px, 0)`
      }
      const wantLayer = tick >= LAYER_START_FRAME && outro < 0.02 && !playback.active
      if (wantLayer !== layerOn) {
        layerOn = wantLayer
        layerBox.classList.toggle('is-on', wantLayer)
      }
      if (wantLayer) {
        const t = clamp01((tick - LAYER_RAMP[0]) / (LAYER_RAMP[1] - LAYER_RAMP[0]))
        const n = Math.max(1, Math.round(1 + (LAYER_TOTAL - 1) * smoothstep(t)))
        layerValue.textContent = String(n).padStart(3, '0')
        if (layerFill) layerFill.style.transform = `scaleY(${(n / LAYER_TOTAL).toFixed(4)})`
      }
      const g = depthOn || layerOn ? 'on' : ''
      if (g !== gaugeAttr) {
        gaugeAttr = g
        stage.dataset.gauge = g
      }

      // About sits beside the film once it has become a figure
      if (about) {
        const wantAbout = outro > PLAYABLE
        if (wantAbout !== aboutShown) showAbout(wantAbout)
      }

      // every overlay takes ink or white from the picture underneath it
      for (const p of probes) {
        const r = p.rect
        const pts: [number, number][] = [
          [r.x + r.w * 0.5, r.y + r.h * 0.5],
          [r.x + r.w * 0.12, r.y + r.h * 0.25],
          [r.x + r.w * 0.88, r.y + r.h * 0.25],
          [r.x + r.w * 0.12, r.y + r.h * 0.75],
          [r.x + r.w * 0.88, r.y + r.h * 0.75],
        ]
        let sum = 0
        for (const [x, y] of pts) sum += screenLuma(x, y)
        const tone = toneFor(sum / pts.length, p.tone)
        if (tone !== p.tone) {
          p.tone = tone
          p.el.dataset.tone = tone
        }
      }

      // and so does the navigation bar, one part at a time
      const navTone = (xs: number[], prev: Tone) => {
        let sum = 0
        for (const fx of xs) sum += screenLuma(vw * fx, 34)
        return toneFor(sum / xs.length, prev)
      }
      const prevNav = getFilmNav()
      setFilmNav({
        tone: navTone([0.03, 0.07, 0.11, 0.15], prevNav.tone),
        linksTone: navTone([0.38, 0.43, 0.48, 0.53, 0.58, 0.62], prevNav.linksTone),
        clockTone: navTone(mobile ? [0.8, 0.86, 0.92] : [0.86, 0.9, 0.94], prevNav.clockTone),
        hero: targetVh < HERO_EXIT_VH * 0.8,
        quietRight: !mobile && outro === 0 && tick > DRAWING_FRAMES[0] && tick < DRAWING_FRAMES[1],
      })
    }

    let loaderDone = false
    const updateLoader = () => {
      if (loaderDone) return
      const p = store.bufferedShare()
      loadBar.style.transform = `scaleX(${Math.min(1, p).toFixed(3)})`
      loadPct.textContent = `${p >= 0.999 ? 100 : Math.min(99, Math.floor(p * 100))}%`
      if (p >= 0.999) {
        loaderDone = true
        loader.classList.add('is-done')
      }
    }

    // ------------------------------------------------------------ loop
    let lastT = performance.now()
    const loop = (now: number) => {
      if (!alive) return
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000))
      lastT = now
      if (playback.active) {
        playback.tick = Math.min(LAST_TICK, playback.tick + dt * FILM_FPS)
        if (playback.tick >= LAST_TICK) stopPlayback()
        dirty = true
      }
      if (onScreen && (dirty || targetVh !== renderedVh)) {
        renderedVh = targetVh
        render()
        dirty = false
      }
      if (loaderDirty) {
        loaderDirty = false
        updateLoader()
      }
      raf = requestAnimationFrame(loop)
    }

    // ------------------------------------------------------------ rail (desktop)
    const onRailClick = (ev: Event) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-rail-tick]')
      if (!btn) return
      const ch = CHAPTERS[Number(btn.dataset.index)]
      const at = ch.start === 0 ? 0 : vhForFrame(ch.start + 1)
      scrollToY(sectionTop + at * unit)
    }
    stage.addEventListener('click', onRailClick)

    // ------------------------------------------------------------ opening
    let resplitAfterIntro = false
    const finishIntro = () => {
      introDone = true
      if (resplitAfterIntro) {
        resplitAfterIntro = false
        buildSplits()
        measureProbes()
      }
      intro.open = 1
      intro.scale = 1
      setFilmNav({ ready: true })
      dirty = true
    }
    const skipIntro = () => {
      gsap.set(heroInner, { visibility: 'visible' })
      gsap.set([hudInner], { opacity: 1 })
      gsap.set(horizon, { opacity: 0 })
      finishIntro()
    }
    const playIntro = () => {
      gsap
        .timeline({ onUpdate: () => void (dirty = true), onComplete: finishIntro })
        .to(intro, { open: 1, duration: 1.1, ease: 'expo.inOut' }, 0)
        .to(intro, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0)
        .to(horizon, { opacity: 0, duration: 0.5, ease: 'power2.out' }, 0.4)
        .set(heroInner, { visibility: 'visible' }, 0.2)
        .fromTo(heroChars, { yPercent: 112 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.02 }, 0.2)
        .fromTo(heroEyebrow, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' }, 0.5)
        .fromTo(heroLeadLines, { yPercent: -112 }, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.06 }, 0.35)
        .to(hudInner, { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.7)
        .add(() => setFilmNav({ ready: true }), 0.6)
    }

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

    // The opening plays once per visit. Coming back to the homepage later
    // (Back, the logo, a link) shows the page straight away.
    let seenOpening = false
    try {
      seenOpening = sessionStorage.getItem('rh-opening') === '1'
      sessionStorage.setItem('rh-opening', '1')
    } catch {
      /* storage blocked: play it */
    }
    const startAtTop = targetVh < 0.05 && !reduceMotion && !seenOpening
    if (startAtTop) {
      intro.open = 0
      intro.scale = 1.12
      gsap.fromTo(horizon, { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'expo.inOut', delay: 0.05 })
    }

    window.addEventListener('scroll', readScroll, { passive: true })

    // Wait for the type and the first frame, but never hold the page for long.
    const mountedAt = performance.now()
    let started = false
    const begin = () => {
      if (!alive || started) return
      started = true
      buildSplits()
      measureProbes()
      // Back/Forward or a section link may have moved the page since mount.
      readScroll()
      if (!startAtTop || targetVh >= 0.05) {
        skipIntro()
        return
      }
      const wait = Math.max(0, 620 - (performance.now() - mountedAt))
      window.setTimeout(() => {
        if (!alive) return
        if (store.nearest(0, 0) < 0) intro.scale = 1
        playIntro()
      }, wait)
    }
    // Ask for the faces by name: document.fonts.ready can settle before the new
    // text has been styled, and then the lines would be split in a fallback font.
    const fontsReady = document.fonts
      ? Promise.all([
          document.fonts.load('540 40px InterVariable'),
          document.fonts.load('400 12px "JetBrains Mono"'),
          document.fonts.load('500 12px "JetBrains Mono"'),
        ])
          // then anything else the page has started loading meanwhile
          .then(() => document.fonts.ready)
          .then(
            () => undefined,
            () => undefined,
          )
      : Promise.resolve()
    // A face that arrives late (slow connection, timeout) re-splits the text.
    const onFontsLoaded = () => {
      if (!alive || !started) return
      // never pull the hero's letters out from under the opening animation
      if (!introDone) {
        resplitAfterIntro = true
        return
      }
      buildSplits()
      measureProbes()
      dirty = true
    }
    document.fonts?.addEventListener('loadingdone', onFontsLoaded)
    const firstFrame = new Promise<void>((resolve) => {
      const check = () => {
        if (store.nearest(0, 0) >= 0 || !alive) resolve()
        else window.setTimeout(check, 30)
      }
      check()
    })
    Promise.all([fontsReady, firstFrame]).then(begin)
    const beginTimeout = window.setTimeout(begin, 2600)

    let resizeTimer = 0
    const onWinResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        if (!started) return
        buildSplits()
        measureProbes()
        sectionTop = section.getBoundingClientRect().top + window.scrollY
        readScroll()
        dirty = true
      }, 180)
    }
    window.addEventListener('resize', onWinResize)

    raf = requestAnimationFrame(loop)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      cancelAnimationFrame(roFrame)
      window.clearTimeout(beginTimeout)
      window.clearTimeout(resizeTimer)
      store.stop()
      ro.disconnect()
      window.removeEventListener('scroll', readScroll)
      window.removeEventListener('resize', onWinResize)
      document.fonts?.removeEventListener('loadingdone', onFontsLoaded)
      stage.removeEventListener('click', onRailClick)
      replay?.removeEventListener('click', onReplay)
      gsap.killTweensOf([intro, horizon, heroInner, heroEyebrow, hudInner, figIndex, figText])
      if (about && outroCap) gsap.killTweensOf([about, outroCap])
      blockParts.forEach((p) => gsap.killTweensOf(p.items))
      splits.forEach((s) => s.revert())
      section.style.height = ''
    }
  }, [mobile, profile])

  return (
    <section
      ref={sectionRef}
      className="rh-film"
      data-profile={profile}
      style={{ height: `${((mobile ? MOBILE_TOTAL_VH : TOTAL_VH) + 1) * 100}vh` }}
      data-nav-section="film"
      aria-label="Introduction"
    >
      <div ref={stageRef} className="rh-film__stage">
        <div className="rh-film__media" data-media>
          <picture>
            <source type="image/avif" srcSet={frameUrl(profile, 0)} />
            <img
              className="rh-film__poster"
              data-poster
              src={fallbackUrl(profile, 0)}
              alt=""
              aria-hidden="true"
              decoding="async"
              {...{ fetchpriority: 'high' }}
            />
          </picture>
          <canvas ref={canvasRef} className="rh-film__canvas" aria-hidden="true" />
        </div>
        <div className="rh-horizon" data-horizon aria-hidden="true" />
        {mobile ? null : <div className="rh-figure-frame" data-figure-frame aria-hidden="true" />}

        <div className="rh-hero" data-hero>
          <div className="rh-hero__inner" data-hero-inner>
            <div className="rh-hero__top" data-hero-top>
              <p className="rh-hero__eyebrow" data-hero-eyebrow>
                <span className="rh-dot" aria-hidden="true" />
                {HERO_EYEBROW}
                <span aria-hidden="true">·</span>
                {HERO_PLACE}
              </p>
              <h1 className="rh-hero__title" data-hero-title>
                Ruairí{' '}
                <br />
                O’Flaherty
              </h1>
            </div>
            <div className="rh-hero__bottom" data-hero-bottom>
              <p className="rh-hero__lead" data-hero-lead>
                {HERO_LEAD}
              </p>
            </div>
          </div>
        </div>


        {TEXT_BLOCKS.map((b) => (
          <div key={b.id} className="rh-block" data-block={b.id} data-adapt aria-hidden="true">
            <p className="rh-block__label" data-block-label>
              <span>
                <span className="rh-mono">{b.index}</span>
                {b.label}
              </span>
            </p>
            <h2 className="rh-block__title" data-block-title>
              {b.title}
            </h2>
            <p className="rh-block__body" data-block-body>
              {b.body}
            </p>
          </div>
        ))}

        <div className="rh-callouts" aria-hidden="true">
          {CALLOUTS.map((c) => (
            <div key={c.key} className="rh-callout" data-callout={c.key}>
              <span className="rh-callout__num" data-callout-num>
                {c.index}
              </span>
              <span className="rh-callout__text" data-callout-text>
                {c.text}
              </span>
            </div>
          ))}
        </div>

        <div className="rh-hud" data-hud>
          <div className="rh-hud__inner" data-hud-inner>
            {mobile ? null : (
              <nav className="rh-rail" aria-label="Film chapters">
                <ol>
                  {CHAPTERS.map((ch, i) => (
                    <li key={ch.id}>
                      <button
                        type="button"
                        className="rh-rail__tick"
                        data-rail-tick
                        data-index={i}
                        data-adapt
                        aria-label={`${ch.index} ${ch.rail}`}
                      >
                        <span className="rh-rail__dot" />
                        <span className="rh-rail__label" aria-hidden="true">
                          <span className="rh-mono">{ch.index}</span>
                          {ch.rail}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            <p className="rh-figcap" data-adapt aria-hidden="true">
              <span className="rh-figcap__clip">
                <span className="rh-mono" data-fig-index>
                  Dublin
                </span>
              </span>
              <span className="rh-figcap__clip">
                <span data-fig-text>Ireland</span>
              </span>
            </p>

            <div className="rh-timecode" data-adapt aria-hidden="true">
              <span className="rh-timecode__load" data-load>
                <span>Loading film</span>
                <span className="rh-timecode__bar">
                  <span data-load-bar />
                </span>
                <span className="rh-mono" data-load-pct>
                  0%
                </span>
              </span>
              <span className="rh-mono" data-tc>
                00:00.0
              </span>
              <span className="rh-mono rh-timecode__total">/ {fmtTime(LAST_TICK / FILM_FPS)}</span>
            </div>

            <div className="rh-gauge" data-depth data-adapt aria-hidden="true">
              {mobile ? null : (
                <div className="rh-gauge__window">
                  <div className="rh-gauge__ruler" data-depth-ruler>
                    {Array.from({ length: 21 }, (_, m) => (
                      <span
                        key={m}
                        className={`rh-gauge__mark${m % 5 === 0 ? ' is-major' : ''}`}
                        style={{ top: `${m * DEPTH_PX_PER_M}px` }}
                      >
                        {m % 5 === 0 ? <span className="rh-mono">{m}</span> : null}
                      </span>
                    ))}
                  </div>
                  <span className="rh-gauge__needle" />
                </div>
              )}
              <p className="rh-gauge__readout">
                <span>Depth</span>
                <span className="rh-mono" data-depth-value>
                  00.0 m
                </span>
              </p>
            </div>

            <div className="rh-gauge" data-layer data-adapt aria-hidden="true">
              {mobile ? null : (
                <div className="rh-gauge__column">
                  <span className="rh-gauge__fill" data-layer-fill />
                </div>
              )}
              <p className="rh-gauge__readout">
                <span>Layer</span>
                <span className="rh-mono">
                  <span data-layer-value>001</span> / {LAYER_TOTAL}
                </span>
              </p>
            </div>
          </div>
        </div>

        {mobile ? null : (
          <>
            <div className="rh-about" data-about>
              <p className="rh-about__label" data-about-label>
                <span className="rh-mono">06</span>
                Who I am
              </p>
              <p className="rh-about__lead" data-about-lead>
                {ABOUT_TEXT}
              </p>
              <dl className="rh-about__facts">
                {ABOUT_FACTS.map(([k, v]) => (
                  <div key={k} className="rh-about__fact" data-about-fact>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rh-outro-cap" data-outro-cap>
              <span>
                {FILM_CREDIT}
              </span>
              <button type="button" className="rh-replay" data-replay aria-pressed="false">
                <svg viewBox="0 0 9 10" aria-hidden="true" className="rh-replay__play">
                  <path d="M0 0l9 5-9 5z" fill="currentColor" />
                </svg>
                <svg viewBox="0 0 9 10" aria-hidden="true" className="rh-replay__pause">
                  <path d="M1 0h2.4v10H1zM5.6 0H8v10H5.6z" fill="currentColor" />
                </svg>
                <span data-replay-label>Play the film</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* What the film says, for screen readers */}
      <div className="sr-only">
        {TEXT_BLOCKS.map((b) => (
          <section key={b.id} aria-label={b.label}>
            <h2>{b.title}</h2>
            <p>{b.body}</p>
          </section>
        ))}
      </div>
    </section>
  )
}
