import { Link } from 'react-router-dom'
import { projects } from '../content/projects'
import { PageHead } from '../components/PageHead'
import { Img } from '../components/Img'
import { Closing } from '../components/Closing'
import { ArrowRight } from '../components/Icons'
import { useReveals } from '../lib/reveal'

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
                <span className="work__art art art--develop">
                  <Img
                    src={p.art.src}
                    alt={p.art.alt}
                    sizes="(min-width: 900px) 50vw, 100vw"
                    className="art__img"
                    eager={i === 0}
                  />
                </span>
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
