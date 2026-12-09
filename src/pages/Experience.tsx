import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { roles, studies } from '../content/experience'
import { PageHead } from '../components/PageHead'
import { Img } from '../components/Img'
import { Closing } from '../components/Closing'
import { ArrowRight } from '../components/Icons'
import { Crosshair } from '../components/Marks'
import { useReveals } from '../lib/reveal'

/** Work and study. The SRLK placement in full, then each role and the degree as a row with its art. */
export default function Experience() {
  const ref = useReveals<HTMLDivElement>()
  const [srlk, ...others] = roles
  return (
    <div ref={ref} className="page">
      <PageHead
        title="Experience"
        lead="Placements, work and study, newest first."
      />

      <article
        id={srlk.id}
        className="feature wrap"
        aria-labelledby={`${srlk.id}-title`}
      >
        <header className="feature__head reveal">
          <p className="feature__when t-small">
            {srlk.when}, {srlk.where}
          </p>
          <h2 id={`${srlk.id}-title`} className="t-h2">
            {srlk.org}
          </h2>
          <p className="feature__role t-lead">{srlk.role}</p>
        </header>

        <div className="feature__grid">
          <div className="feature__text">
            <div className="prose t-body reveal">
              {srlk.body?.map(p => (
                <p key={p.slice(0, 32)}>{p}</p>
              ))}
            </div>
          </div>
          <aside className="feature__side reveal" aria-label="Placement facts">
            <figure className="art art--develop feature__art">
              <Img
                src={srlk.art.src}
                alt={srlk.art.alt}
                sizes="(min-width: 900px) 36vw, 100vw"
                className="art__img"
              />
            </figure>
            {srlk.facts && (
              <dl className="facts">
                {srlk.facts.map(f => (
                  <div key={f.label} className="facts__row">
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </aside>
        </div>

        {srlk.photos && (
          <div className="feature__photos">
            {srlk.photos.map((p, i) => (
              <figure
                key={p.src}
                className={`feature__photo feature__photo--${i} reveal`}
                style={{ '--i': i } as CSSProperties}
              >
                <Img
                  src={p.src}
                  alt={p.alt}
                  sizes={
                    i === 0
                      ? '(min-width: 900px) 33vw, 100vw'
                      : '(min-width: 900px) 50vw, 100vw'
                  }
                  className="feature__img"
                />
                <figcaption className="t-small t-muted">{p.alt}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </article>

      <section className="wrap rows-section" aria-labelledby="work-title">
        <div className="rows-section__head reveal">
          <h2 id="work-title" className="t-h2">
            Other work
          </h2>
          <Crosshair className="rows-section__mark" />
        </div>
        <ol className="rows">
          {others.map(r => (
            <li key={r.id} id={r.id} className="row reveal">
              <p className="row__when t-small tnum">{r.when}</p>
              <div className="row__main">
                <h3 className="row__title t-h3">{r.org}</h3>
                <p className="row__role t-ui">{r.role}</p>
                <p className="row__text t-body">{r.summary}</p>
                {r.link && (
                  <Link
                    to={r.link.to}
                    viewTransition
                    className="row__link t-ui"
                  >
                    {r.link.label}
                    <ArrowRight />
                  </Link>
                )}
                {r.photos && (
                  <div className="row__photos">
                    {r.photos.map(p => (
                      <Img
                        key={p.src}
                        src={p.src}
                        alt={p.alt}
                        sizes="(min-width: 900px) 22vw, 50vw"
                        className="row__photo"
                      />
                    ))}
                  </div>
                )}
              </div>
              <figure className="row__art art art--develop">
                <Img
                  src={r.art.src}
                  alt={r.art.alt}
                  sizes="(min-width: 900px) 26vw, 100vw"
                  className="art__img"
                />
              </figure>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap rows-section" aria-labelledby="study-title">
        <div className="rows-section__head reveal">
          <h2 id="study-title" className="t-h2">
            Education
          </h2>
          <Crosshair className="rows-section__mark" />
        </div>
        <ol className="rows">
          {studies.map(s => (
            <li
              key={s.id}
              id={s.id}
              className={`row reveal${s.art ? '' : ' row--plain'}`}
            >
              <p className="row__when t-small tnum">{s.when}</p>
              <div className="row__main">
                <h3 className="row__title t-h3">{s.title}</h3>
                <p className="row__role t-ui">{s.org}</p>
                <p className="row__text t-body">{s.text}</p>
              </div>
              {s.art && (
                <figure className="row__art art art--develop">
                  <Img
                    src={s.art.src}
                    alt={s.art.alt}
                    sizes="(min-width: 900px) 26vw, 100vw"
                    className="art__img"
                  />
                </figure>
              )}
            </li>
          ))}
        </ol>
      </section>

      <Closing variant="page" />
    </div>
  )
}
