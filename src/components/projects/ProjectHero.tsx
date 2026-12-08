import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import SmartImage from '../SmartImage'
import { isExternalUrl } from '../../lib/utils'
import type { Project } from '../../types'
import ProjectVisual from './ProjectVisual'
import { aspectOf } from './media'

export interface ProjectLink {
  key: string
  label: string
  url: string
  primary?: boolean
}

interface ProjectHeroProps {
  project: Project
  cover?: string
  logo?: string
  links: ProjectLink[]
}

/**
 * Title block first, then the cover photo in a plain frame: side by side when
 * the photo is portrait, full width underneath when it is landscape. Projects
 * without a photo show their diagram in the same frame.
 */
export default function ProjectHero({
  project,
  cover,
  logo,
  links,
}: ProjectHeroProps) {
  const ratio = cover ? aspectOf(cover) ?? 1.5 : 1.5
  const portrait = Boolean(cover) && ratio < 1

  const text = (
    <div>
      <div className="flex items-center gap-3 sm:gap-4">
        {logo && (
          <SmartImage
            src={logo}
            alt={`${project.title} logo`}
            sizes="80px"
            priority
            className="h-12 w-12 shrink-0 rounded-xl border border-line/10 bg-surface object-cover sm:h-16 sm:w-16"
          />
        )}
        <h1 className="heading-1 text-ink">{project.title}</h1>
      </div>

      <p className="prose mt-4 max-w-2xl text-base sm:text-lg">
        {project.description}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-3 text-sm">
        <ul className="flex flex-wrap items-center gap-2 text-ink-muted">
          {project.tags
            .filter(tag => !tag.includes('[TODO'))
            .map(tag => (
              <li
                key={tag}
                className="rounded-full border border-line/10 px-3 py-1"
              >
                {tag}
              </li>
            ))}
        </ul>

        {links.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {links.map(link => (
              <a
                key={link.key}
                href={link.url}
                target={isExternalUrl(link.url) ? '_blank' : undefined}
                rel={isExternalUrl(link.url) ? 'noopener noreferrer' : undefined}
                className="inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1 font-medium text-bg transition-colors duration-base hover:bg-accent"
              >
                {link.label}
                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <header className="pt-10 sm:pt-14">
      <div className="shell">
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-sm text-ink-muted transition-colors duration-base hover:text-accent"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          All projects
        </Link>

        {portrait && cover ? (
          <div className="mt-6 grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-16">
            {text}
            <div className="overflow-hidden rounded-2xl bg-surface aspect-[4/5]">
              <SmartImage
                src={cover}
                alt={`${project.title}: cover photo`}
                priority
                sizes="(min-width: 1024px) 24rem, 92vw"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6">{text}</div>
            {(cover || project.caseStudy) && (
            <div
              className={`mt-10 overflow-hidden rounded-2xl bg-surface ${
                cover ? 'aspect-[4/3] sm:aspect-[16/9]' : 'h-[24rem] sm:h-auto sm:aspect-[21/9]'
              }`}
            >
              {cover ? (
                <SmartImage
                  src={cover}
                  alt={`${project.title}: cover image`}
                  priority
                  sizes="(min-width: 1280px) 1280px, 92vw"
                  className="h-full w-full object-cover"
                />
              ) : project.caseStudy ? (
                <ProjectVisual variant={project.caseStudy.variant} />
              ) : null}
            </div>
            )}
          </>
        )}
      </div>
    </header>
  )
}
