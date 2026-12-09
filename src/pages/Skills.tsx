import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { skillArt, skills } from '../content/skills'
import { PageHead } from '../components/PageHead'
import { Img } from '../components/Img'
import { Closing } from '../components/Closing'
import { useReveals } from '../lib/reveal'

const picture = (id: string) => {
  const s = skills.find(k => k.id === id)!
  return s.images[0] ?? skillArt[id]
}

/** Each discipline as a row: what it covers, the tools and where they were used. A viewer beside the list shows
 *  real work from the row in the middle of the screen, swapping with a plotter wipe. */
export default function Skills() {
  const ref = useReveals<HTMLDivElement>()
  const list = useRef<HTMLOListElement>(null)
  const [active, setActive] = useState(skills[0].id)

  useEffect(() => {
    const el = list.current
    if (!el) return
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries)
          if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.id!)
      },
      { rootMargin: '-45% 0px -45% 0px' }
    )
    el.querySelectorAll('[data-id]').forEach(li => io.observe(li))
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className="page">
      <PageHead
        title="Skills"
        lead="What I work with, and where I have used it."
      />
      <section className="wrap skills" aria-label="Skills">
        <ol ref={list} className="skills__list">
          {skills.map(s => {
            const pic = picture(s.id)
            return (
              <li
                key={s.id}
                id={s.id}
                data-id={s.id}
                className="skill reveal"
                data-active={active === s.id ? 'true' : 'false'}
                onMouseEnter={() => setActive(s.id)}
              >
                <h2 className="skill__title t-h3">{s.title}</h2>
                <p className="skill__text t-body">{s.text}</p>
                <dl className="skill__meta">
                  <div>
                    <dt>Tools</dt>
                    <dd>{s.tools.join(', ')}</dd>
                  </div>
                  <div>
                    <dt>Used in</dt>
                    <dd>
                      {s.usedIn.map((u, i) => (
                        <span key={u.to}>
                          {i > 0 && ', '}
                          <Link to={u.to} viewTransition className="link">
                            {u.label}
                          </Link>
                        </span>
                      ))}
                    </dd>
                  </div>
                </dl>
                <figure className="skill__inline">
                  <Img
                    src={pic.src}
                    alt={pic.alt}
                    sizes="100vw"
                    className="skill__inline-img"
                  />
                </figure>
              </li>
            )
          })}
        </ol>
        <div className="viewer" aria-hidden="true">
          <div className="viewer__frame">
            {skills.map(s => {
              const pic = picture(s.id)
              return (
                <figure
                  key={s.id}
                  className="viewer__item"
                  data-on={active === s.id ? 'true' : 'false'}
                >
                  <Img
                    src={pic.src}
                    alt=""
                    sizes="(min-width: 900px) 40vw, 1px"
                    className="viewer__img"
                  />
                  <figcaption className="viewer__caption t-small">
                    {pic.alt}
                  </figcaption>
                </figure>
              )
            })}
            <span className="viewer__cross viewer__cross--tl" />
            <span className="viewer__cross viewer__cross--br" />
          </div>
        </div>
      </section>
      <Closing variant="page" />
    </div>
  )
}
