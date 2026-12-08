import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useFilmNav } from './film/navState'
import { ColumnMark } from './ui/Brand'
import { useDublinTime } from '../lib/time'
import { useFocusTrap, useScrollLock } from '../lib/dialog'
import { CONTACT } from '../content/home'

/** The same links, in the same order, on every page. */
export const PAGES: { label: string; href: string }[] = [
  { label: 'Projects', href: '/projects' },
  { label: 'Experience', href: '/experience' },
  { label: 'Skills', href: '/skills' },
  { label: 'Photos', href: '/photos' },
  { label: 'Contact', href: '/contact' },
]
const MENU = [{ label: 'Home', href: '/' }, ...PAGES]

const isCurrent = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)

/**
 * The navigation bar, identical on every page. It is a solid paper bar with
 * a hairline underneath, except over the homepage film, where it turns
 * transparent and each part takes ink or white from the picture beneath it.
 */
export function SiteNav({ film = false }: { film?: boolean }) {
  const { pathname } = useLocation()
  const filmTone = useFilmNav()
  const time = useDublinTime()
  const [overFilm, setOverFilm] = useState(film)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  useScrollLock(open)
  // Tab stays within the bar and the open menu, so Close is always reachable
  useFocusTrap(rootRef, open)

  // close on any change of page
  useEffect(() => setOpen(false), [pathname])

  // the film section's extent, measured when the layout changes rather than on every scroll
  useEffect(() => {
    if (!film) {
      setOverFilm(false)
      return
    }
    let raf = 0
    let end = -1
    const measure = () => {
      const el = document.querySelector<HTMLElement>('[data-film-section]')
      if (!el) {
        end = -1
        return
      }
      const r = el.getBoundingClientRect()
      // the pinned stage starts to leave the top of the screen one screen before the section ends
      end = r.bottom + window.scrollY - window.innerHeight
    }
    const update = () => {
      raf = 0
      setOverFilm(end > 0 && window.scrollY < end + 8)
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
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    // the menu is for narrow screens; widening the window puts the links back in the bar
    const mq = window.matchMedia('(min-width: 900px)')
    const onWide = () => mq.matches && setOpen(false)
    window.addEventListener('keydown', onKey)
    mq.addEventListener('change', onWide)
    return () => {
      window.removeEventListener('keydown', onKey)
      mq.removeEventListener('change', onWide)
    }
  }, [open])

  const clear = overFilm && !open
  const tone = (part: 'brand' | 'links' | 'time') => (open ? 'light' : clear ? filmTone[part] : 'ink')

  return (
    <div ref={rootRef} className="nav-root">
      <header className={`nav${clear ? ' is-clear' : ''}${open ? ' is-open' : ''}`}>
        <div className="nav__in wrap">
          <Link
            to="/"
            className="nav__brand"
            data-tone={tone('brand')}
            aria-label="Ruairí O’Flaherty, home"
            onClick={(e) => {
              setOpen(false)
              if (pathname === '/') {
                // already home: back to the top rather than reloading
                e.preventDefault()
                const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
              }
            }}
          >
            <ColumnMark />
            <span>Ruairí O’Flaherty</span>
          </Link>

          <nav className="nav__links" aria-label="Primary" data-tone={tone('links')}>
            <ul>
              {PAGES.map((p) => (
                <li key={p.href}>
                  <Link
                    to={p.href}
                    className="nav__link"
                    aria-current={isCurrent(pathname, p.href) ? 'page' : undefined}
                  >
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <p className="nav__time" data-tone={tone('time')}>
            <span>Dublin</span>
            <span className="num">{time}</span>
          </p>

          <button
            ref={buttonRef}
            type="button"
            className="nav__menu"
            data-tone={tone('links')}
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="nav__menu-label">{open ? 'Close' : 'Menu'}</span>
            <span className="nav__menu-icon" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div id="site-menu" className={`menu on-dark${open ? ' is-open' : ''}`} aria-hidden={!open}>
        <nav className="menu__in wrap" aria-label="Menu">
          <ol className="menu__list">
            {MENU.map((p, i) => (
              <li key={p.href} style={{ transitionDelay: open ? `${60 + i * 30}ms` : '0ms' }}>
                <Link
                  to={p.href}
                  className="menu__link"
                  tabIndex={open ? 0 : -1}
                  aria-current={isCurrent(pathname, p.href) ? 'page' : undefined}
                  data-autofocus={i === 0 ? '' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <span className="menu__n num">{String(i).padStart(2, '0')}</span>
                  {p.label}
                </Link>
              </li>
            ))}
          </ol>
          <div className="menu__foot">
            <a className="link" href={`mailto:${CONTACT.email}`} tabIndex={open ? 0 : -1}>
              {CONTACT.email}
            </a>
            <span>
              Dublin <span className="num">{time}</span>
            </span>
          </div>
        </nav>
      </div>
    </div>
  )
}
