import { Link } from 'react-router-dom'
import { cvData } from '../content/cv'

const PAGES = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'Experience', to: '/experience' },
  { label: 'Skills', to: '/skills' },
  { label: 'Photos', to: '/photos' },
  { label: 'Contact', to: '/contact' },
]

const ELSEWHERE = [
  { label: 'Email', href: `mailto:${cvData.person.email}` },
  { label: 'LinkedIn', href: cvData.person.links.linkedin ?? '' },
  { label: 'GitHub', href: cvData.person.links.github ?? '' },
]

/** The one footer, on the homepage and every other page. */
export function Footer() {
  const year = new Date().getFullYear()
  const toTop = () => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
  }
  return (
    <footer className="site-foot" data-nav-tone="ink">
      <div className="site-foot__grid">
        <div>
          <p className="site-foot__name">{cvData.person.name}</p>
          <p className="site-foot__meta">Mechanical engineering student at UCD, Dublin</p>
        </div>
        <nav aria-label="Footer">
          <p className="site-foot__head">Pages</p>
          <ul className="site-foot__list site-foot__list--pages">
            {PAGES.map((p) => (
              <li key={p.to}>
                <Link to={p.to}>{p.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="site-foot__head">Elsewhere</p>
          <ul className="site-foot__list">
            {ELSEWHERE.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="site-foot__bar">
        <span>© {year} {cvData.person.name}</span>
        <button type="button" onClick={toTop}>
          Back to top
        </button>
      </div>
    </footer>
  )
}
