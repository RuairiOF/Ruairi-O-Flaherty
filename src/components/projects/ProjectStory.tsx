import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Reveal from './Reveal'

interface ProjectStoryProps {
  about?: string
  /** longDescription split on blank lines */
  paragraphs: string[]
  /** Link the phrase "ROF's 3D" to its project page (off on that page itself) */
  linkRofs: boolean
}

/** Auto-links the one cross-reference that appears in the copy. */
function withProjectLinks(text: string, enabled: boolean): ReactNode {
  if (!enabled || !/ROF[’']s 3D/.test(text)) return text
  return text.split(/(ROF[’']s 3D)/g).map((part, index) =>
    /^ROF[’']s 3D$/.test(part) ? (
      <Link
        key={index}
        to="/projects/rofs-3d"
        className="font-medium text-accent underline-offset-4 hover:underline"
      >
        {part}
      </Link>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  )
}

/** Label on the left, the write-up on the right. */
export default function ProjectStory({
  about,
  paragraphs,
  linkRofs,
}: ProjectStoryProps) {
  if (!about && paragraphs.length === 0) return null

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] lg:gap-12">
      <div className="lg:sticky lg:top-28 lg:h-max">
        <p className="eyebrow">About</p>
        <span aria-hidden="true" className="mt-4 hidden h-px w-12 bg-line/15 lg:block" />
      </div>

      <div className="max-w-2xl space-y-6">
        {about && (
          <Reveal>
            <p className="text-lg leading-relaxed text-ink">{about}</p>
          </Reveal>
        )}

        {paragraphs.map((paragraph, index) => (
          <Reveal key={index}>
            <p className="prose">{withProjectLinks(paragraph, linkRofs)}</p>
          </Reveal>
        ))}
      </div>
    </div>
  )
}
