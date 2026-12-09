import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { nav, person } from '../content/site'
import { useNavState } from '../lib/tone'
import { holdScroll } from '../lib/smooth'

/** The one navbar, identical on every page. Its colour follows what is underneath it. */
export function Navbar() {
  const tone = useNavState()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => setOpen(false), [location.pathname])

  useEffect(() => {
    const html = document.documentElement
    html.classList.toggle('menu-open', open)
    if (!open) return
    const release = holdScroll()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      html.classList.remove('menu-open')
      release()
    }
  }, [open])

  return (
    <>
      <header
        className="nav"
        data-left={open ? 'ink' : tone.left}
        data-right={open ? 'ink' : tone.right}
        data-solid={tone.solid && !open ? 'true' : 'false'}
      >
        <div className="nav__inner wrap">
          <Link
            to="/"
            className="nav__name"
            viewTransition
            aria-label={`${person.name}, home`}
          >
            {person.name}
          </Link>
          <nav className="nav__links" aria-label="Main">
            {nav.map((item, i) => (
              <NavLink
                key={item.to}
                to={item.to}
                viewTransition
                className="nav__link"
                data-tone={open ? 'ink' : (tone.links?.[i] ?? tone.right)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <button
            ref={button}
            type="button"
            className="nav__menu"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen(o => !o)}
          >
            <span className="nav__menu-lines" aria-hidden="true">
              <span />
              <span />
            </span>
            <span className="visually-hidden">
              {open ? 'Close menu' : 'Menu'}
            </span>
          </button>
        </div>
      </header>
      <Menu open={open} />
    </>
  )
}

function Menu({ open }: { open: boolean }) {
  const first = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true })
  }, [open])
  return (
    <div
      id="site-menu"
      className="menu"
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
    >
      <div className="menu__inner wrap">
        <nav aria-label="Menu">
          <ul className="menu__list">
            <li style={{ ['--i' as string]: 0 }}>
              <Link ref={first} to="/" viewTransition className="menu__link">
                Home
              </Link>
            </li>
            {nav.map((item, i) => (
              <li key={item.to} style={{ ['--i' as string]: i + 1 }}>
                <NavLink to={item.to} viewTransition className="menu__link">
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="menu__foot">
          <a href={`mailto:${person.email}`} className="link">
            {person.email}
          </a>
          <span>
            <a
              href={person.linkedin}
              className="link"
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
            <a
              href={person.github}
              className="link"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </span>
        </div>
      </div>
    </div>
  )
}
