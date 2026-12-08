import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { SEO } from '../components/SEO'
import { PageHead } from '../components/ui/Heads'
import { cvData } from '../content/cv'
import { DISCIPLINES } from '../content/home'
import { getStaticSeoPage } from '../content/seo-pages'
import { useReveal } from '../lib/reveal'

/** Which of the skill write-ups in cv.ts sit under each heading, and where each one was used. */
const GROUPS: { name: string; items: string[] }[] = [
  { name: 'Design', items: ['SolidWorks and Fusion 360', '3D modelling and rendering'] },
  { name: 'Make', items: ['3D printing and manufacturing', 'Electronics and prototyping', 'Site engineering'] },
  { name: 'Software', items: ['Software development', 'Cloud and deployment', 'AI and automation'] },
  { name: 'Business', items: ['Business and logistics', 'Advertising and paid media', 'Social media and content'] },
]

const USED_IN: Record<string, { label: string; href: string }[]> = {
  '3D printing and manufacturing': [
    { label: 'ROF’s 3D', href: '/projects/rofs-3d' },
    { label: 'Printbot', href: '/projects/printbot' },
    { label: 'SRLK placement', href: '/experience#srlk-construction-technologies' },
  ],
  'Electronics and prototyping': [{ label: 'SleepTracker100', href: '/projects/sleeptracker100' }],
  'Site engineering': [{ label: 'Walls Construction', href: '/experience#walls-construction' }],
  'Software development': [
    { label: 'EirPost', href: '/projects/eirpost' },
    { label: 'Printbot', href: '/projects/printbot' },
  ],
  'Cloud and deployment': [{ label: 'SleepTracker100', href: '/projects/sleeptracker100' }],
  'AI and automation': [{ label: 'SleepTracker100', href: '/projects/sleeptracker100' }],
  'Business and logistics': [
    { label: 'EirPost', href: '/projects/eirpost' },
    { label: 'ROF’s 3D', href: '/projects/rofs-3d' },
  ],
  'Social media and content': [{ label: 'ROF’s 3D', href: '/projects/rofs-3d' }],
}

export function Skills() {
  const seo = getStaticSeoPage('/skills')
  const ref = useRef<HTMLDivElement>(null)
  useReveal(ref)
  const byTitle = new Map(cvData.skills.showcases.map((s) => [s.title, s]))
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
        title="Skills"
        lead="What I use for design, making, software and the business side, and where I’ve used it."
        meta="Four areas"
      />
      <div className="wrap skills">
        {GROUPS.map((g, gi) => {
          const d = DISCIPLINES.find((x) => x.name === g.name)
          return (
            <section key={g.name} className="sk" aria-labelledby={`sk-${gi}`}>
              <header className="sk__head" data-reveal>
                <span className="dim" aria-hidden="true" />
                <p className="sk__n num">{String(gi + 1).padStart(2, '0')}</p>
                <h2 className="sk__name t-h2" id={`sk-${gi}`}>
                  {g.name}
                </h2>
                {d ? <p className="sk__what">{d.what}</p> : null}
              </header>
              <div className="sk__items">
                {g.items.map((title) => {
                  const s = byTitle.get(title)
                  if (!s) return null
                  const used = USED_IN[title]
                  return (
                    <article key={title} className="sk__item" data-reveal>
                      <h3 className="sk__title">{s.title}</h3>
                      <div className="sk__body">
                        <p className="sk__desc">{s.description}</p>
                        <dl className="sk__meta">
                          <div>
                            <dt>Tools</dt>
                            <dd>{s.tools.join(', ')}</dd>
                          </div>
                          {used ? (
                            <div>
                              <dt>Used in</dt>
                              <dd>
                                {used.map((u, i) => (
                                  <span key={u.href}>
                                    {i ? ', ' : ''}
                                    <Link className="link" to={u.href}>
                                      {u.label}
                                    </Link>
                                  </span>
                                ))}
                              </dd>
                            </div>
                          ) : null}
                        </dl>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
