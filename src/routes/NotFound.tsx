import { Link } from 'react-router-dom'
import { SEO } from '../components/SEO'
import { Figure } from '../components/ui/Figure'
import { PageHead } from '../components/ui/Heads'
import { ArrowRight } from '../components/ui/Icons'
import { Img } from '../components/ui/Img'

export function NotFound() {
  return (
    <div>
      <SEO title="Page not found" description="This page does not exist or has moved." noindex nofollow />
      <PageHead title="Page not found" lead="This page doesn’t exist or has moved. These are the main parts of the site." meta="Error 404" />
      <section className="wrap nf">
        <ul className="rows nf__links">
          {[
            { label: 'Home', href: '/' },
            { label: 'Projects', href: '/projects' },
            { label: 'Experience', href: '/experience' },
            { label: 'Contact', href: '/contact' },
          ].map((l) => (
            <li key={l.href} className="row">
              <Link className="nf__link" to={l.href}>
                {l.label}
                <ArrowRight />
              </Link>
            </li>
          ))}
        </ul>
        <Figure className="nf__plate">
          <Img src="/images/plates/headland.webp" alt="" ratio={16 / 9} sizes="(min-width: 1000px) 50vw, 100vw" />
        </Figure>
      </section>
    </div>
  )
}
