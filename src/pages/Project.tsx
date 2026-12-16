import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { projectBySlug, projects } from '../content/projects'
import { artGround } from '../content/art'
import { Print } from '../components/Print'
import { Gallery } from '../components/Gallery'
import { Diagram } from '../components/Diagram'
import { Closing } from '../components/Closing'
import { ArrowOut, ArrowRight } from '../components/Icons'
import { addToneRegion } from '../lib/tone'
import { useReveals } from '../lib/reveal'
import { morphName } from '../lib/morph'
import NotFound from './NotFound'

/** Column counts that keep a gallery even at every width. */
function columnsFor(n: number): [number, number, number] {
  if (n <= 1) return [1, 1, 1]
  if (n === 2) return [2, 2, 2]
  if (n === 3) return [1, 3, 3]
  if (n === 4) return [2, 2, 4]
  if (n % 4 === 0 && n % 3 === 0) return [2, 3, 4]
  if (n % 3 === 0) return [2, 3, 3]
  return [2, 2, 4]
}

export default function ProjectPage() {
  const { slug = '' } = useParams()
  const project = projectBySlug(slug)
  const ref = useReveals<HTMLDivElement>([slug])
  const band = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!band.current) return
    return addToneRegion(band.current, 'light', 1)
  }, [slug])

  if (!project) return <NotFound />

  const index = projects.indexOf(project)
  const next = projects[(index + 1) % projects.length]

  return (
    <div ref={ref} className="page page--project" key={project.slug}>
      <header
        ref={band}
        className="band"
        style={{
          ['--ground' as string]: artGround[project.art.src] ?? '#0a2f70',
        }}
      >
        <Print
          as="div"
          art={project.art}
          sizes="(min-width: 900px) 70vw, 100vw"
          className="band__art"
          develop="ground"
          hero
          decorative
          transitionName={morphName(`art-${project.slug}`)}
        />
        <div className="band__inner wrap">
          <p className="band__crumb t-small">
            <Link to="/projects" viewTransition className="link">
              Projects
            </Link>
          </p>
          <h1 className="band__title t-h1">{project.title}</h1>
          <p className="band__lead t-lead">{project.summary}</p>
        </div>
      </header>

      <div className="project wrap">
        <aside className="project__facts reveal" aria-label="Project facts">
          <dl className="facts">
            {project.facts.map(f => (
              <div key={f.label} className="facts__row">
                <dt>{f.label}</dt>
                <dd>
                  {f.href ? (
                    <a
                      href={f.href}
                      target="_blank"
                      rel="noreferrer"
                      className="link"
                    >
                      {f.value}
                    </a>
                  ) : (
                    f.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {project.links && project.links.length > 0 && (
            <ul className="project__links">
              {project.links.map(l => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    className="out-link t-ui"
                  >
                    {l.label}
                    <ArrowOut />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <div className="project__body">
          <div className="prose t-body reveal">
            {project.body.map(p => (
              <p key={p.slice(0, 32)}>{p}</p>
            ))}
          </div>
          {project.related && (
            <p className="project__related t-ui reveal">
              <span className="t-muted">See also </span>
              <Link to={project.related.to} viewTransition className="link">
                {project.related.label}
              </Link>
            </p>
          )}
        </div>
      </div>

      {project.diagram && (
        <div className="wrap section-sm">
          <Diagram diagram={project.diagram} />
        </div>
      )}

      {project.photos && project.photos.length > 0 && (
        <section className="wrap section-sm" aria-labelledby="photos-title">
          <h2 id="photos-title" className="t-h3 section-title reveal">
            {project.photosTitle ?? 'Photos'}
          </h2>
          <Gallery
            photos={project.photos}
            columns={columnsFor(project.photos.length)}
            label={`${project.photosTitle ?? 'Photos'} of ${project.title}`}
          />
        </section>
      )}

      <nav className="wrap next" aria-label="Next project">
        <Link
          to={`/projects/${next.slug}`}
          viewTransition
          className="next__link reveal"
        >
          <span className="next__label t-small">Next project</span>
          <span className="next__title t-h2">{next.title}</span>
          <span className="next__kind t-body t-muted">{next.kind}</span>
          <ArrowRight className="next__arrow" />
        </Link>
      </nav>

      <Closing variant="page" />
    </div>
  )
}
