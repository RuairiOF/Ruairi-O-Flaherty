import { Link } from 'react-router-dom'
import { projects } from '../content/projects'
import { PageHead } from '../components/PageHead'
import { Print } from '../components/Print'
import { Closing } from '../components/Closing'
import { ArrowRight } from '../components/Icons'
import { useReveals } from '../lib/reveal'
import { morph } from '../lib/morph'

/** An editorial index of the work: one wide row per project, its cyanotype developing beside it. */
export default function Projects() {
  const ref = useReveals<HTMLDivElement>()
  return (
    <div ref={ref} className="page">
      <PageHead
        title="Projects"
        lead="3D printing, software and a few small businesses, each with its own page."
      />
      <section className="wrap" aria-label="All projects">
        <ol className="work">
          {projects.map((p, i) => (
            <li key={p.slug} className="work__item reveal">
              <Link
                to={`/projects/${p.slug}`}
                viewTransition
                className="work__row"
                onClick={e =>
                  morph(
                    `art-${p.slug}`,
                    e.currentTarget.querySelector('.print')
                  )
                }
              >
                <span className="work__text">
                  <span className="work__kind t-small">{p.kind}</span>
                  <span className="work__title t-h2">{p.title}</span>
                  <span className="work__summary t-body">{p.summary}</span>
                  <span className="work__more t-ui">
                    Read more
                    <ArrowRight />
                  </span>
                </span>
                <Print
                  as="span"
                  art={p.art}
                  sizes="(min-width: 900px) 50vw, 100vw"
                  className="work__art"
                  eager={i === 0}
                  morph
                />
              </Link>
            </li>
          ))}
        </ol>
        <p className="work__also reveal">
          <span className="t-muted">Also:</span>{' '}
          <Link to="/ai" viewTransition className="link">
            how I use AI
          </Link>
          , a short page about the assistant I run.
        </p>
      </section>
      <Closing variant="page" />
    </div>
  )
}
