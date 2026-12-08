import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useFilmNav } from './navTone'
import { scrollToY } from './scroll'
import { useDublinTime } from './useDublinTime'
import { useFocusTrap, useScrollLock } from '../../lib/dialog'

/** The same links, in the same order, on every page. */
const LINKS: { label: string; href: string }[] = [
  { label: 'Projects', href: '/projects' },
  { label: 'Experience', href: '/experience' },
  { label: 'Skills', href: '/skills' },
  { label: 'Photos', href: '/photos' },
  { label: 'Contact', href: '/contact' },
]
const MENU = [{ label: 'Home', href: '/' }, ...LINKS]

function Roll({ children }: { children: string }) {
  return (
    <>
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </>
  )
}

/**
 * The site navigation, identical on every page. Over the homepage film it is
 * transparent and takes its colour from the picture; everywhere else it is a
 * solid bar that reads data-nav-tone from the section underneath.
 */
export function HomeNav({ film }: { film: boolean }) {
  const { pathname } = useLocation()
  const filmState = useFilmNav()
  const time = useDublinTime()
  const [overFilm, setOverFilm] = useState(film)
  const [sectionTone, setSectionTone] = useState<'ink' | 'light'>('ink')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useScrollLock(menuOpen)
  useFocusTrap(menuRef, menuOpen)

  useEffect(() => {
    setMenuOpen(false)
    let raf = 0
    // Section edges in page coordinates, measured when the layout changes rather
    // than on every scroll frame, so scrolling never forces a layout.
    let filmTop = 0
    let filmEnd = -1
    let toneSections: { top: number; bottom: number; tone: 'ink' | 'light' }[] = []
    const measure = () => {
      const y = window.scrollY
      const filmEl = film ? document.querySelector<HTMLElement>('[data-nav-section="film"]') : null
      if (filmEl) {
        const r = filmEl.getBoundingClientRect()
        filmTop = r.top + y
        // the pinned stage leaves the top of the screen one screen before the section ends
        filmEnd = r.bottom + y - window.innerHeight
      } else filmEnd = -1
      toneSections = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-tone]')).map((el) => {
        const r = el.getBoundingClientRect()
        return { top: r.top + y, bottom: r.bottom + y, tone: el.dataset.navTone === 'light' ? 'light' : 'ink' }
      })
    }
    const update = () => {
      raf = 0
      const y = window.scrollY
      const probe = y + 36
      const onFilm = filmEnd > 0 && y >= filmTop - 36 && y < filmEnd + 36
      setOverFilm(onFilm)
      if (!onFilm) {
        let tone: 'ink' | 'light' = 'ink'
        for (const s of toneSections) if (probe >= s.top && probe < s.bottom) tone = s.tone
        setSectionTone(tone)
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    const onLayout = () => {
      measure()
      onScroll()
    }
    measure()
    update()
    const ro = new ResizeObserver(onLayout)
    ro.observe(document.body)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onLayout)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onLayout)
    }
  }, [film, pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const overPicture = overFilm && !menuOpen
  const tone = menuOpen ? 'light' : overPicture ? filmState.tone : sectionTone
  const linksTone = menuOpen ? 'light' : overPicture ? filmState.linksTone : sectionTone
  const clockTone = menuOpen ? 'light' : overPicture ? filmState.clockTone : sectionTone
  const classes = [
    'rh-nav',
    !overFilm && !menuOpen ? 'is-solid' : '',
    overPicture ? 'is-film' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const bg = sectionTone === 'light' ? 'var(--cobalt)' : 'var(--paper)'

  return (
    <>
      <header
        className={classes}
        data-tone={tone}
        style={
          {
            '--nav-bg': bg,
            '--nav-rule': sectionTone === 'light' ? 'rgb(255 255 255 / 0.14)' : 'rgb(10 22 49 / 0.08)',
            transition: 'color 0.5s var(--ease)',
          } as React.CSSProperties
        }
      >
        <Link
          to="/"
          className="rh-wordmark"
          aria-label="Ruairí O’Flaherty, home"
          onClick={(e) => {
            setMenuOpen(false)
            // already home: go back to the top instead of reloading the page
            if (pathname === '/') {
              e.preventDefault()
              scrollToY(0)
            }
          }}
        >
          <span>Ruairí O’Flaherty</span>
        </Link>

        <nav aria-label="Primary" data-tone={linksTone}>
          <ul className="rh-nav__links">
            {LINKS.map((l) => (
              <li key={l.label}>
                <Link to={l.href} className="rh-roll" aria-current={pathname.startsWith(l.href) ? 'page' : undefined}>
                  <Roll>{l.label}</Roll>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p
          className="rh-nav__clock"
          data-tone={clockTone}
          style={{
            opacity: overFilm && filmState.quietRight ? 0 : 1,
            transition: 'opacity 0.5s var(--ease)',
          }}
        >
          <span>Dublin</span>
          <span className="rh-mono">{time}</span>
        </p>

        <button
          type="button"
          className="rh-nav__menu"
          aria-expanded={menuOpen}
          aria-controls="rh-menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? 'Close' : 'Menu'}
          <i aria-hidden="true" />
        </button>
      </header>

      <div ref={menuRef} id="rh-menu" className={`rh-menu${menuOpen ? ' is-open' : ''}`} aria-hidden={!menuOpen}>
        <button type="button" className="rh-menu__close" onClick={() => setMenuOpen(false)} tabIndex={menuOpen ? 0 : -1}>Close menu</button>
        <ul>
          {MENU.map((l) => (
            <li key={l.label}>
              <Link
                to={l.href}
                tabIndex={menuOpen ? 0 : -1}
                aria-current={(l.href === '/' ? pathname === '/' : pathname.startsWith(l.href)) ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <p>
          Dublin <span className="rh-mono">{time}</span>
        </p>
      </div>
    </>
  )
}
