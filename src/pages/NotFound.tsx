import { Link } from 'react-router-dom'
import { PageHead } from '../components/PageHead'
import { Closing } from '../components/Closing'
import { ArrowRight } from '../components/Icons'

export default function NotFound() {
  return (
    <div className="page">
      <PageHead
        title="Page not found"
        lead="This page does not exist, or it has moved."
      >
        <ul className="lost">
          {[
            ['Home', '/'],
            ['Projects', '/projects'],
            ['Experience', '/experience'],
          ].map(([label, to]) => (
            <li key={to}>
              <Link to={to} viewTransition className="lost__link t-ui">
                {label}
                <ArrowRight />
              </Link>
            </li>
          ))}
        </ul>
      </PageHead>
      <Closing variant="page" />
    </div>
  )
}
