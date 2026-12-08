import { Link } from 'react-router-dom'
import { cvData } from '../../content/cv'
import { ABOUT, DISCIPLINES, FEATURED, MORE, type Featured } from '../../content/home'
import { Figure } from '../ui/Figure'
import { SectionHead } from '../ui/Heads'
import { ArrowOut, ArrowRight } from '../ui/Icons'
import { Img } from '../ui/Img'
import { Timeline } from '../ui/Timeline'
import { ContactBlock } from './ContactBlock'
import { slugify, timelineRows } from '../../content/derived'

/** After the film on phones (and in the stills version), the About text gets a section of its own. */
export function AboutSection() {
  return (
    <section className="section about" id="about" aria-labelledby="about-title">
      <div className="wrap">
        <SectionHead label="About" id="about-title" title="Mechanical engineering student at UCD, Dublin." />
        <div className="about__grid">
          <p className="about__text t-lead" data-reveal>
            {ABOUT.text}
          </p>
          <dl className="spec about__facts" data-reveal>
            {ABOUT.facts.map(([k, v]) => (
              <div key={k} className="spec__row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function Feature({ f, flip }: { f: Featured; flip: boolean }) {
  const href = `/projects/${f.slug}`
  return (
    <article className={`feature${flip ? ' feature--flip' : ''}`} aria-labelledby={`feature-${f.slug}`}>
      <div className="feature__text" data-reveal>
        <p className="feature__meta">
          <span className="num feature__n">{f.index}</span>
          {f.role}
        </p>
        <h3 className="feature__title t-h2" id={`feature-${f.slug}`}>
          <Link to={href}>{f.title}</Link>
        </h3>
        <p className="feature__desc">{f.desc}</p>
        <div className="stats feature__stats">
          {f.stats.map((s) => (
            <div key={s.label} className="stat">
              <p className="stat__value">{s.value}</p>
              <p className="stat__label">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="feature__links">
          {f.links.map((l) =>
            l.external ? (
              <a key={l.href} className="go" href={l.href} target="_blank" rel="noreferrer">
                {l.label}
                <ArrowOut />
              </a>
            ) : (
              <Link key={l.href} className="go go--cobalt" to={l.href}>
                {l.label}
                <span className="sr-only"> about {f.title}</span>
                <ArrowRight />
              </Link>
            ),
          )}
        </div>
      </div>
      <Figure className="feature__main" caption={f.image.caption} reveal>
        <Link to={href} tabIndex={-1} aria-hidden="true" className="feature__pic">
          <Img src={f.image.src} alt={f.image.alt} sizes="(min-width: 1000px) 56vw, 100vw" />
        </Link>
      </Figure>
    </article>
  )
}

export function ProjectsSection() {
  return (
    <section className="section" id="projects" aria-labelledby="projects-title">
      <div className="wrap">
        <SectionHead
          index="01"
          label="Projects"
          id="projects-title"
          title="A shipping service, a 3D-printing shop and some smaller projects."
          aside={
            <Link className="go" to="/projects">
              All projects
              <ArrowRight />
            </Link>
          }
        />
        <div className="features">
          {FEATURED.map((f, i) => (
            <Feature key={f.slug} f={f} flip={i % 2 === 1} />
          ))}
        </div>
        <div className="more">
          <h3 className="more__head" data-reveal>
            More projects
          </h3>
          <ul className="rows">
            {MORE.map((m) => (
              <li key={m.slug} className="row" data-reveal>
                <Link to={`/projects/${m.slug}`} className="more__link">
                  <span className="more__n num">{m.index}</span>
                  <span className="more__title">{m.title}</span>
                  <span className="more__desc">{m.desc}</span>
                  <span className="more__meta">{m.meta}</span>
                  <ArrowRight className="more__arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function ExperienceSection() {
  const roles = cvData.experience.filter((e) => e.summary)
  return (
    <section className="band on-dark" id="experience" aria-labelledby="experience-title">
      <div className="chart" aria-hidden="true" />
      <div className="wrap section band__in">
        <SectionHead
          index="02"
          label="Experience"
          id="experience-title"
          title="Placements, a startup programme and my own business."
          aside={
            <Link className="go" to="/experience">
              All experience
              <ArrowRight />
            </Link>
          }
        />
        <div data-reveal>
          <Timeline rows={timelineRows()} from={2023} to={2027} />
        </div>
        <ul className="rows roles">
          {roles.map((r) => (
            <li key={r.company} className="row role" data-reveal>
              <Link to={`/experience#${slugify(r.company)}`} className="role__link">
                <span className="role__when num">{r.dates}</span>
                <span className="role__who">
                  <span className="role__org">{r.company}</span>
                  <span className="role__title">{r.role}</span>
                </span>
                <span className="role__sum">{r.summary}</span>
                <span className="role__where">{r.location}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function SkillsSection() {
  return (
    <section className="section" id="skills" aria-labelledby="skills-title">
      <div className="wrap">
        <SectionHead
          index="03"
          label="Skills"
          id="skills-title"
          title="What I use for design, making, software and the business side."
          aside={
            <Link className="go" to="/skills">
              All skills
              <ArrowRight />
            </Link>
          }
        />
        <div className="disc">
          {DISCIPLINES.map((d) => (
            <div key={d.name} className="disc__col" data-reveal>
              <span className="dim" aria-hidden="true" />
              <p className="disc__n num">{d.index}</p>
              <h3 className="disc__name t-h3">{d.name}</h3>
              <p className="disc__what">{d.what}</p>
              <ul className="names">
                {d.tools.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function ContactSection() {
  return (
    <section className="section contact" id="contact" aria-labelledby="contact-title">
      <div className="wrap">
        <SectionHead index="04" label="Contact" id="contact-title" title="Email is the best way to reach me." />
        <ContactBlock />
      </div>
    </section>
  )
}
