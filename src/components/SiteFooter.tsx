import { Link } from 'react-router-dom'
import { PAGES } from './SiteNav'
import { ColumnMark } from './ui/Brand'
import { ArrowOut, ArrowUp } from './ui/Icons'
import { Target } from './ui/Marks'
import { CONTACT } from '../content/home'

const ELSEWHERE = [
  { label: 'Email', href: `mailto:${CONTACT.email}` },
  { label: 'LinkedIn', href: CONTACT.linkedin },
  { label: 'GitHub', href: CONTACT.github },
]

/** The one footer, on the homepage and every other page. */
export function SiteFooter() {
  const toTop = () => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
  }
  return (
    <footer className="foot on-dark">
      <div className="foot__chart" aria-hidden="true" />
      <div className="wrap foot__in">
        <Target className="foot__target foot__target--l" />
        <Target className="foot__target foot__target--r" />
        <div className="foot__top">
          <div className="foot__id">
            <ColumnMark className="foot__mark" />
            <p className="foot__name">Ruairí O’Flaherty</p>
            <p className="foot__meta">Mechanical engineering student at UCD, Dublin.</p>
          </div>
          <nav className="foot__col foot__col--pages" aria-label="Footer">
            <p className="foot__head">Pages</p>
            <ul>
              <li>
                <Link to="/">Home</Link>
              </li>
              {PAGES.map((p) => (
                <li key={p.href}>
                  <Link to={p.href}>{p.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="foot__col foot__col--else">
            <p className="foot__head">Elsewhere</p>
            <ul>
              {ELSEWHERE.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                  >
                    {l.label}
                    {l.href.startsWith('http') ? <ArrowOut /> : null}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="foot__bar">
          <span>© {new Date().getFullYear()} Ruairí O’Flaherty</span>
          <span className="foot__coords num">53.35° N, 6.26° W</span>
          <button type="button" className="foot__top-link" onClick={toTop}>
            Back to top
            <ArrowUp />
          </button>
        </div>
      </div>
    </footer>
  )
}
