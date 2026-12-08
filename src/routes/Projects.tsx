import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { SEO } from '../components/SEO'
import { PageHead } from '../components/ui/Heads'
import { ArrowRight } from '../components/ui/Icons'
import { Img } from '../components/ui/Img'
import { Plate } from '../components/ui/Plates'
import { CropMarks } from '../components/ui/Marks'
import { getStaticSeoPage } from '../content/seo-pages'
import { PROJECTS, firstSentence, mediaFor } from '../content/projects'
import { useReveal } from '../lib/reveal'

export function Projects() {
  const seo = getStaticSeoPage('/projects')
  const ref = useRef<HTMLDivElement>(null)
  useReveal(ref)
  return (
    <div ref={ref}>
      <SEO
        title={seo?.title}
        description={seo?.description}
        keywords={seo?.keywords}
        image={seo?.image}
        imageAlt={seo?.imageAlt}
        url={seo?.path}
        type={seo?.type}
        structuredData={seo?.structuredData}
      />
      <PageHead
        title="Projects"
        lead="Two businesses I started, and the things I’ve built alongside them."
        meta={`${PROJECTS.length} projects`}
      />
      <section className="wrap plist" aria-label="All projects">
        <ol className="rows">
          {PROJECTS.map((p, i) => {
            const m = mediaFor(p)
            return (
              <li key={p.slug} className="row prow" data-reveal>
                <Link to={`/projects/${p.slug}`} className="prow__link">
                  <span className="prow__n num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="prow__text">
                    <span className="prow__title">
                      {p.title}
                      <ArrowRight className="prow__arrow" />
                    </span>
                    <span className="prow__desc">{firstSentence(p.description)}</span>
                    <span className="prow__tags">{p.tags.slice(0, 3).join(', ')}</span>
                  </span>
                  <span className="prow__pic">
                    <span className="prow__frame">
                      {m.cover ? (
                        <Img src={m.cover} alt="" ratio={4 / 3} sizes="(min-width: 900px) 34vw, 100vw" priority={i === 0} />
                      ) : (
                        <Plate slug={p.slug} />
                      )}
                      <CropMarks />
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
