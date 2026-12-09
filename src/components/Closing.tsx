import { type RefObject, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { closing, footerLinks, person } from '../content/site'
import { addToneRegion } from '../lib/tone'
import { reducedMotion, scrollToY } from '../lib/scroll'
import { LOOP } from '../film/assets'
import { rippleAt, useWater } from '../gl/useWater'

interface ClosingProps {
  /** `home`: sits over the film's own pinned loop. `page`: brings its own loop video. */
  variant: 'home' | 'page'
  /** The contact page uses the closing section as the whole page. */
  asPage?: boolean
}

/** The end of every page: the surface seen from under the water, contact details and the footer. */
export function Closing({ variant, asPage = false }: ClosingProps) {
  const root = useRef<HTMLElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const HeadingTag = asPage ? 'h1' : 'h2'

  // Navbar: ink over the bright surface, light over the calm blue below it.
  useEffect(() => {
    const el = root.current
    const top = surface.current
    if (!el || !top) return
    return addToneRegion(
      el,
      () => {
        const r = top.getBoundingClientRect()
        // Past the surface the contact block itself runs under the navbar (short screens), so it gets a backing.
        return r.bottom > 34
          ? { left: 'ink', right: 'ink' }
          : { left: 'light', right: 'light', solid: true }
      },
      2
    )
  }, [])

  // The hairline to the surface draws once the section is properly in view.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add('is-in')
          io.disconnect()
        }
      },
      { threshold: 0.35 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // The line up to the light disturbs the water where it meets the surface.
  const touchSurface = (el: Element, strength: number) => {
    const line = el.querySelector('.surface__line')
    const b = (line ?? el).getBoundingClientRect()
    rippleAt(el, b.left + b.width / 2, b.top + 4, strength)
  }

  const backToSurface = (e: React.MouseEvent<HTMLButtonElement>) => {
    touchSurface(e.currentTarget, 1.6)
    const onDone = () => {
      const target = document.getElementById('main')
      target?.focus({ preventScroll: true })
    }
    scrollToY(0, { duration: variant === 'home' ? 2800 : undefined, onDone })
  }

  return (
    <section
      ref={root}
      id="contact"
      className={`closing closing--${variant} on-blue`}
      aria-labelledby="contact-title"
    >
      {variant === 'page' && <LoopVideo root={root} />}
      <div className="closing__inner wrap">
        <div ref={surface} className="closing__surface">
          {!asPage && (
            <button
              type="button"
              className="surface"
              onClick={backToSurface}
              onPointerEnter={e => touchSurface(e.currentTarget, 0.7)}
            >
              <svg
                className="surface__line"
                viewBox="0 0 40 160"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <line x1="20" y1="158" x2="20" y2="14" pathLength={1} />
                <line x1="12" y1="14" x2="28" y2="14" pathLength={1} />
                <path d="M14 26 L20 14 L26 26" pathLength={1} />
              </svg>
              <span className="surface__label">Back to the surface</span>
            </button>
          )}
        </div>

        <div className="closing__contact">
          <div className="closing__main">
            <p className="closing__label">
              <span>{closing.label}</span>
              <span className="closing__label-rule" aria-hidden="true" />
            </p>
            <HeadingTag id="contact-title" className="closing__heading">
              {closing.heading}
            </HeadingTag>
            <a className="closing__email" href={`mailto:${person.email}`}>
              {person.email}
            </a>
            <div className="closing__actions">
              <CopyEmail />
              <a className="btn btn--line" href={`mailto:${person.email}`}>
                Open in mail app
              </a>
            </div>
          </div>
          <dl className="closing__facts">
            <div>
              <dt>LinkedIn</dt>
              <dd>
                <a
                  href={person.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="closing__out"
                >
                  {person.linkedinLabel}
                  <Arrow />
                </a>
              </dd>
            </div>
            <div>
              <dt>GitHub</dt>
              <dd>
                <a
                  href={person.github}
                  target="_blank"
                  rel="noreferrer"
                  className="closing__out"
                >
                  {person.githubLabel}
                  <Arrow />
                </a>
              </dd>
            </div>
            <div>
              <dt>Based in</dt>
              <dd>
                {person.city}, {person.country}
              </dd>
            </div>
            <div>
              <dt>Time in Dublin</dt>
              <dd>
                <DublinTime />
              </dd>
            </div>
          </dl>
        </div>

        <footer className="footer">
          <p className="footer__name">© 2026 {person.name}</p>
          <nav className="footer__links" aria-label="Footer">
            {footerLinks.map(l => (
              <Link
                key={l.to}
                to={l.to}
                viewTransition
                aria-current={location.pathname === l.to ? 'page' : undefined}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <p className="footer__coords">{person.coordinates}</p>
        </footer>
      </div>
    </section>
  )
}

function Arrow() {
  return (
    <svg
      className="arrow-out"
      viewBox="0 0 12 12"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 9 L9 3 M4.5 3 H9 V7.5" />
    </svg>
  )
}

function CopyEmail() {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 2200)
    return () => window.clearTimeout(t)
  }, [copied])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email)
      setCopied(true)
    } catch {
      window.location.href = `mailto:${person.email}`
    }
  }
  return (
    <button
      type="button"
      className="btn btn--solid closing__copy"
      onClick={copy}
      aria-live="polite"
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        focusable="false"
        className="closing__copy-icon"
      >
        {copied ? (
          <path d="M3 8.5 L6.5 12 L13 4.5" />
        ) : (
          <>
            <rect x="5.5" y="5.5" width="8" height="8" />
            <path d="M10.5 3 H3 V10.5" />
          </>
        )}
      </svg>
      <span className="closing__copy-text">
        {copied ? 'Copied' : 'Copy email'}
      </span>
    </button>
  )
}

function DublinTime() {
  const [time, setTime] = useState('')
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-IE', {
      timeZone: 'Europe/Dublin',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const tick = () => setTime(fmt.format(new Date()))
    tick()
    const id = window.setInterval(tick, 10000)
    return () => window.clearInterval(id)
  }, [])
  return <time className="tnum closing__time">{time || '00:00'}</time>
}

/** The closing loop for ordinary pages: plays only while on screen, never with reduced motion. */
function LoopVideo({ root }: { root: RefObject<HTMLElement> }) {
  const ref = useRef<HTMLVideoElement>(null)
  const poster = useRef<HTMLImageElement>(null)
  const water = useRef<HTMLCanvasElement>(null)
  const [portrait, setPortrait] = useState<boolean | null>(null)

  // The loop is water you can touch: the playing video, or its poster until the video has a frame.
  useWater(water, root, () => {
    const v = ref.current
    if (v && v.readyState >= 2 && !v.paused) return v
    const img = poster.current
    return img && img.complete && img.naturalWidth ? img : null
  })

  useEffect(() => {
    const mq = window.matchMedia('(max-aspect-ratio: 14/25)')
    const set = () => setPortrait(mq.matches)
    set()
    mq.addEventListener('change', set)
    return () => mq.removeEventListener('change', set)
  }, [])

  useEffect(() => {
    const v = ref.current
    if (!v || portrait === null) return
    v.load()
    if (reducedMotion()) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => undefined)
        else v.pause()
      },
      { threshold: 0.05 }
    )
    io.observe(v)
    return () => io.disconnect()
  }, [portrait])

  const set = portrait ? LOOP.phone : LOOP.wide
  return (
    <div className="closing__media" aria-hidden="true">
      <picture>
        <source
          media="(max-aspect-ratio: 14/25)"
          srcSet={LOOP.phone.posterAvif}
          type="image/avif"
        />
        <source srcSet={LOOP.wide.posterAvif} type="image/avif" />
        <img
          ref={poster}
          className="closing__poster"
          src={LOOP.wide.posterJpg}
          alt=""
          width={1920}
          height={1080}
          loading="lazy"
          decoding="async"
        />
      </picture>
      <video
        ref={ref}
        className="closing__video"
        muted
        playsInline
        loop
        preload="none"
        disablePictureInPicture
      >
        {portrait !== null && (
          <>
            <source src={set.av1} type='video/mp4; codecs="av01.0.08M.08"' />
            <source src={set.h264} type="video/mp4" />
          </>
        )}
      </video>
      <canvas ref={water} className="closing__water" aria-hidden="true" />
    </div>
  )
}
