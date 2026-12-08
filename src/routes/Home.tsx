import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import { SEO } from '../components/SEO'
import { getStaticSeoPage } from '../content/seo-pages'
import { FilmStage } from '../components/homefilm/FilmStage'
import { StaticAbout, StaticIntro } from '../components/homefilm/StaticIntro'
import { HomeNav } from '../components/homefilm/HomeNav'
import {
  Arrow,
  ContactSection,
  ExperienceSection,
  ToolsSection,
  WorkSection,
} from '../components/homefilm/Sections'
import { useCursorFx, useHomeMotion } from '../components/homefilm/useHomeMotion'
import { stopScroll } from '../components/homefilm/scroll'
import { Footer } from '../components/Footer'
import '../styles/home.css'

type Mode = 'desktop' | 'mobile' | 'static'

/**
 * Landscape screens get the full-frame film, portrait screens the phone cut
 * that follows the action, and anyone who has asked for less motion or less
 * data gets the stills.
 */
function pickMode(): Mode {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static'
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (c?.saveData) return 'static'
  const w = window.innerWidth
  const h = window.innerHeight
  if (w >= 1024 && h >= 560) return 'desktop'
  // any landscape screen, including a phone on its side: the portrait cut's
  // text would sit below the bottom of a short, wide screen
  if (w / h >= 1.2) return 'desktop'
  return 'mobile'
}

/** Where the reader is, in terms that survive the page being rebuilt for another mode. */
type Place = { film: number } | { id: string; dy: number }

function readPlace(): Place | null {
  const y = window.scrollY
  const film = document.querySelector<HTMLElement>('[data-nav-section="film"]')
  if (film) {
    const top = film.getBoundingClientRect().top + y
    const span = film.offsetHeight - window.innerHeight
    if (y < top + span) return { film: span > 0 ? Math.max(0, (y - top) / span) : 0 }
  }
  for (const id of ['contact', 'tools', 'experience', 'work']) {
    const el = document.getElementById(id)
    const top = el?.getBoundingClientRect().top
    if (top !== undefined && top <= 1) return { id, dy: -top }
  }
  return null
}

function restorePlace(place: Place) {
  let y: number | null = null
  if ('film' in place) {
    const film = document.querySelector<HTMLElement>('[data-nav-section="film"]')
    if (film) {
      const top = film.getBoundingClientRect().top + window.scrollY
      y = top + place.film * Math.max(0, film.offsetHeight - window.innerHeight)
    }
  } else {
    const el = document.getElementById(place.id)
    if (el) y = el.getBoundingClientRect().top + window.scrollY + place.dy
  }
  if (y !== null) window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: 'instant' as ScrollBehavior })
}

function useMode(): [Mode, MutableRefObject<Place | null>] {
  const [mode, setMode] = useState<Mode>(pickMode)
  const place = useRef<Place | null>(null)
  const current = useRef(mode)
  useEffect(() => {
    // The reader's place, taken once scrolling settles. A resize reflows the
    // page before any handler runs, so the place has to be known beforehand.
    let settled: Place | null = null
    let settleTimer = 0
    let resizing = false
    let resizeEnd = 0
    const onScroll = () => {
      if (resizing) return
      window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(() => {
        if (!resizing) settled = readPlace()
      }, 120)
    }
    let timer = 0
    const update = () => {
      resizing = true
      window.clearTimeout(settleTimer)
      window.clearTimeout(resizeEnd)
      resizeEnd = window.setTimeout(() => {
        resizing = false
      }, 600)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const next = pickMode()
        if (next === current.current) return
        // rotating or resizing across the breakpoint rebuilds the film at a
        // different height: put the reader back where they were
        place.current = settled
        current.current = next
        setMode(next)
      }, 150)
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', update)
    mq.addEventListener('change', update)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(settleTimer)
      window.clearTimeout(resizeEnd)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', update)
      mq.removeEventListener('change', update)
    }
  }, [])
  return [mode, place]
}

export function Home() {
  const seo = getStaticSeoPage('/')
  const [picked, place] = useMode()
  // a browser that cannot decode the film's frames gets the stills instead
  const [filmFailed, setFilmFailed] = useState(false)
  const mode: Mode = filmFailed ? 'static' : picked
  const reduce = mode === 'static' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const rootRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add('rh-home')
    return () => {
      html.classList.remove('rh-home')
      stopScroll()
    }
  }, [])

  useLayoutEffect(() => {
    if (!place.current) return
    const p = place.current
    place.current = null
    restorePlace(p)
  }, [mode, place])

  useHomeMotion(rootRef, !reduce, mode)
  useCursorFx(rootRef, mode)

  return (
    <div className="rh" ref={rootRef}>
      <SEO
        title={seo?.title}
        description={seo?.description}
        keywords={seo?.keywords}
        image={seo?.image}
        imageAlt={seo?.imageAlt}
        url={seo?.path}
        type={seo?.type}
        structuredData={seo?.structuredData}
      />
      <a href="#main-content" className="rh-skip">
        Skip to content
      </a>
      <HomeNav film={mode !== 'static'} />
      <main id="main-content" tabIndex={-1}>
        {mode === 'static' ? <StaticIntro key="static" /> : <FilmStage key={mode} profile={mode} onUnsupported={() => setFilmFailed(true)} />}
        {mode === 'mobile' ? <StaticAbout /> : null}
        <WorkSection />
        <ExperienceSection />
        <ToolsSection />
        <ContactSection />
      </main>
      <Footer />
      <div className="rh-cursor" data-cursor-pill aria-hidden="true">
        <span data-cursor-label>View project</span>
        <Arrow />
      </div>
    </div>
  )
}
