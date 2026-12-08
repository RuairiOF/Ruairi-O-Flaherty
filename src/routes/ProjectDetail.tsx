import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Lightbox } from '../components/Lightbox'
import { SEO } from '../components/SEO'
import { Figure } from '../components/ui/Figure'
import { PageHead, SectionHead } from '../components/ui/Heads'
import { ArrowLeft, ArrowOut, ArrowRight } from '../components/ui/Icons'
import { Img, imageSize } from '../components/ui/Img'
import { PhotoRows } from '../components/ui/PhotoRows'
import { Plate } from '../components/ui/Plates'
import { getProjectSeoPage } from '../content/seo-pages'
import { PROJECTS, altFor, linksFor, mediaFor } from '../content/projects'
import { useReveal } from '../lib/reveal'
import type { Project, ProjectCaseStudy } from '../types'
import { NotFound } from './NotFound'

/** "Step 1" labels become plain numbers; the steps run left to right on wide screens. */
function Steps({ study }: { study: ProjectCaseStudy }) {
  return (
    <ol className="steps" data-reveal>
      {study.steps.map((s, i) => (
        <li key={s.title} className="steps__item">
          <span className="steps__mark" aria-hidden="true">
            <span className="steps__dot" />
          </span>
          <p className="steps__n num">{String(i + 1).padStart(2, '0')}</p>
          <h3 className="steps__title">{s.title}</h3>
          <p className="steps__body">{s.description}</p>
          {s.status ? <p className={`steps__status steps__status--${s.status.toLowerCase().replace(/\s+/g, '-')}`}>{s.status}</p> : null}
        </li>
      ))}
    </ol>
  )
}

function CaseStudy({ study }: { study: ProjectCaseStudy }) {
  return (
    <section className="section pd-study" aria-labelledby="study-title">
      <div className="wrap">
        <SectionHead label={study.eyebrow} id="study-title" title={study.title} />
        <p className="pd-study__intro t-lead" data-reveal>
          {study.introduction}
        </p>
        <Steps study={study} />
        <div className="pd-notes">
          {study.sections.map((s) => (
            <article key={s.title} className="pd-note" data-reveal>
              <span className="dim" aria-hidden="true" />
              <p className="pd-note__label">{s.eyebrow}</p>
              <h3 className="pd-note__title t-h3">{s.title}</h3>
              <p className="pd-note__body">{s.body}</p>
              {s.points?.length ? (
                <ul className="names pd-note__points">
                  {s.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
        {study.closing ? (
          <div className="pd-closing" data-reveal>
            <p className="pd-closing__label">{study.closing.label}</p>
            <p className="pd-closing__text t-h3">{study.closing.text}</p>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function Story({ project }: { project: Project }) {
  const paragraphs = (project.longDescription ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const links = linksFor(project)
  const m = mediaFor(project)
  return (
    <section className="wrap pd-body" aria-label="About the project">
      <aside className="pd-spec" data-reveal>
        {m.logo ? (
          <span className="pd-logo">
            <Img src={m.logo} alt={`${project.title} logo`} fit="contain" ratio={1} sizes="96px" />
          </span>
        ) : null}
        <dl className="spec">
          <div className="spec__row">
            <dt>Areas</dt>
            <dd>{project.tags.join(', ')}</dd>
          </div>
          {links.length ? (
            <div className="spec__row">
              <dt>Links</dt>
              <dd className="pd-links">
                {links.map((l) => (
                  <a key={l.href} className="link" href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                    <ArrowOut className="pd-out" />
                  </a>
                ))}
              </dd>
            </div>
          ) : null}
        </dl>
      </aside>
      <div className="pd-story">
        {project.about ? (
          <p className="pd-about t-lead" data-reveal>
            {project.about}
          </p>
        ) : null}
        {paragraphs.map((p, i) => (
          <p key={i} className={`pd-p${!project.about && i === 0 ? ' t-lead' : ' t-body'}`} data-reveal>
            {p}
          </p>
        ))}
        {project.highlights?.length ? (
          <div className="pd-points" data-reveal>
            <h2 className="pd-points__head">In short</h2>
            <ul className="names">
              {project.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}

export function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>()
  const position = PROJECTS.findIndex((p) => p.slug === slug)
  const project = position >= 0 ? PROJECTS[position] : undefined
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<number | null>(null)
  useReveal(ref, slug)

  if (!project) return <NotFound />

  const m = mediaFor(project)
  const seo = getProjectSeoPage(project.slug)
  const coverSize = m.cover ? imageSize(m.cover) : undefined
  const coverRatio = coverSize ? coverSize.width / coverSize.height : 16 / 9
  const rest = m.photos.filter((p) => p !== m.cover)
  const items = m.photos.map((src, i) => ({ src, alt: altFor(src, project, i) }))
  const prev = PROJECTS[(position - 1 + PROJECTS.length) % PROJECTS.length]
  const next = PROJECTS[(position + 1) % PROJECTS.length]

  return (
    <div ref={ref} key={project.slug}>
      <SEO
        title={seo?.title ?? project.title}
        description={seo?.description ?? project.description}
        keywords={seo?.keywords}
        image={seo?.image}
        imageAlt={seo?.imageAlt}
        url={seo?.path ?? `/projects/${project.slug}`}
        type={seo?.type ?? 'article'}
        structuredData={seo?.structuredData}
      />
      <article>
        <PageHead
          crumb={
            <nav aria-label="Breadcrumb">
              <ol>
                <li>
                  <Link to="/projects">Projects</Link>
                </li>
                <li aria-current="page">{project.title}</li>
              </ol>
            </nav>
          }
          title={project.title}
          lead={project.description}
          meta={`Project ${String(position + 1).padStart(2, '0')} of ${String(PROJECTS.length).padStart(2, '0')}`}
        />

        <div className="wrap pd-cover" style={{ ['--ar' as string]: String(coverRatio) }}>
          {m.cover ? (
            <Figure className="pd-cover__fig" reveal>
              <button
                type="button"
                className="pd-cover__btn"
                onClick={() => setOpen(m.photos.indexOf(m.cover!))}
                aria-label="Open the photo larger"
              >
                <Img src={m.cover} alt={altFor(m.cover, project, 0)} priority sizes="(min-width: 1600px) 1600px, 100vw" />
              </button>
            </Figure>
          ) : (
            <Figure className="pd-cover__fig pd-cover__fig--plate" reveal>
              <Plate slug={project.slug} ratio={2} />
            </Figure>
          )}
        </div>

        <Story project={project} />

        {project.caseStudy ? <CaseStudy study={project.caseStudy} /> : null}

        {m.videos.length ? (
          <section className="wrap pd-video" aria-label="Video">
            {m.videos.map((v) => (
              <Figure key={v} className="pd-video__fig" caption="Production footage of the radios" reveal>
                <video
                  className="pd-video__el"
                  src={v.replace(/ /g, '%20')}
                  controls
                  playsInline
                  preload="none"
                  poster={m.cover}
                  width={720}
                  height={1280}
                  aria-label={`${project.title}: production video`}
                />
              </Figure>
            ))}
          </section>
        ) : null}

        {rest.length ? (
          <section className="wrap pd-gallery" aria-labelledby="gallery-title">
            <div className="pd-gallery__head" data-reveal>
              <span className="dim" aria-hidden="true" />
              <h2 id="gallery-title" className="pd-gallery__title">
                Photos
                <span className="num">{rest.length}</span>
              </h2>
            </div>
            <PhotoRows
              photos={rest.map((src) => ({ src, alt: items[m.photos.indexOf(src)].alt }))}
              rowHeight={(w) =>
                // a lone photo is shown larger rather than as a small thumbnail
                rest.length === 1 ? (w < 600 ? 300 : 440) : w < 600 ? 170 : w < 1000 ? 240 : 320
              }
              onOpen={(i) => setOpen(m.photos.indexOf(rest[i]))}
            />
          </section>
        ) : null}

        <nav className="wrap pd-next" aria-label="More projects">
          <Link to={`/projects/${prev.slug}`} className="pd-next__link pd-next__link--prev">
            <span className="pd-next__label">
              <ArrowLeft />
              Previous project
            </span>
            <span className="pd-next__title">{prev.title}</span>
          </Link>
          <Link to={`/projects/${next.slug}`} className="pd-next__link pd-next__link--next">
            <span className="pd-next__label">
              Next project
              <ArrowRight />
            </span>
            <span className="pd-next__title">{next.title}</span>
          </Link>
        </nav>
      </article>
      <Lightbox items={items} index={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}
