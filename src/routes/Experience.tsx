import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lightbox } from '../components/Lightbox'
import { SEO } from '../components/SEO'
import { PageHead, SectionHead } from '../components/ui/Heads'
import { ArrowOut } from '../components/ui/Icons'
import { PhotoRows } from '../components/ui/PhotoRows'
import { Timeline } from '../components/ui/Timeline'
import { cvData } from '../content/cv'
import { slugify, timelineRows } from '../content/derived'
import { getStaticSeoPage } from '../content/seo-pages'
import { useReveal } from '../lib/reveal'
import type { Experience as Role } from '../types'

/** Projects that grew out of a role, linked from it. */
const RELATED: Record<string, { label: string; href: string }> = {
  EirPost: { label: 'The EirPost project', href: '/projects/eirpost' },
  'Patch at Dogpatch Labs': { label: 'The Cashew project', href: '/projects/cashew' },
}

function RoleItem({ role, onOpen }: { role: Role; onOpen: (src: string) => void }) {
  const related = RELATED[role.company]
  const site = role.links?.website ?? role.links?.patch
  return (
    <li id={slugify(role.company)} className="xp" data-reveal>
      <div className="xp__when">
        <p className="xp__dates num">{role.dates}</p>
        {role.location ? <p className="xp__place">{role.location}</p> : null}
      </div>
      <div className="xp__main">
        <h2 className="xp__org t-h3">{role.company}</h2>
        <p className="xp__role">{role.role}</p>
        <ul className="xp__points">
          {role.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        {role.technologies?.length ? <p className="xp__tools">{role.technologies.join(', ')}</p> : null}
        {related || site ? (
          <p className="xp__links">
            {related ? (
              <Link className="link" to={related.href}>
                {related.label}
              </Link>
            ) : null}
            {site ? (
              <a className="link" href={site} target="_blank" rel="noreferrer">
                {new URL(site).host.replace(/^www\./, '')}
                <ArrowOut className="xp__out" />
              </a>
            ) : null}
          </p>
        ) : null}
      </div>
      {role.photos?.length ? (
        <div className="xp__pics">
          <PhotoRows
            photos={role.photos}
            rowHeight={(w) => (w < 500 ? 150 : 200)}
            gap={8}
            onOpen={(i) => onOpen(role.photos![i].src)}
          />
        </div>
      ) : null}
    </li>
  )
}

export function Experience() {
  const seo = getStaticSeoPage('/experience')
  const ref = useRef<HTMLDivElement>(null)
  useReveal(ref)
  const photos = cvData.experience.flatMap((e) => e.photos ?? [])
  const [open, setOpen] = useState<number | null>(null)
  const openSrc = (src: string) => setOpen(photos.findIndex((p) => p.src === src))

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
        title="Experience"
        lead="Summer placements in construction and 3D printing, a startup programme and my own business, alongside my degree at UCD."
        meta="2022 to now"
      />

      <section className="wrap xp-chart" aria-label="Timeline">
        <Timeline rows={timelineRows(true)} from={2022} to={2027} />
      </section>

      <section className="wrap" aria-label="Roles">
        <ol className="xp-list">
          {cvData.experience.map((r) => (
            <RoleItem key={r.company} role={r} onOpen={openSrc} />
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="education-title">
        <div className="wrap">
          <SectionHead label="Education" id="education-title" title="Studying mechanical engineering at UCD since 2023." />
          <ul className="rows edu">
            {cvData.education.map((e) => (
              <li key={e.institution} className="row edu__row" data-reveal>
                <p className="edu__when num">{e.dates}</p>
                <div className="edu__main">
                  <h3 className="edu__what t-h3">{e.degree}</h3>
                  <p className="edu__where">{e.institution}</p>
                </div>
                {e.details ? <p className="edu__details">{e.details}</p> : null}
              </li>
            ))}
            {cvData.awards?.map((a) => (
              <li key={a.title} className="row edu__row" data-reveal>
                <p className="edu__when num">{a.date}</p>
                <div className="edu__main">
                  <h3 className="edu__what t-h3">{a.title}</h3>
                  <p className="edu__where">{a.issuer}</p>
                </div>
                {a.description ? <p className="edu__details">{a.description}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Lightbox items={photos} index={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}
