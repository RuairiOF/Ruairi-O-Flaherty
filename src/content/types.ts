export interface Photo {
  src: string
  alt: string
}

export interface Fact {
  label: string
  value: string
  href?: string
}

export interface LinkOut {
  label: string
  href: string
}

export interface DiagramStep {
  title: string
  text: string
  status?: string
}

/** A drawn diagram on a project page: a row of steps, or two routes compared. */
export interface Diagram {
  kind: 'steps' | 'routes'
  title: string
  intro: string
  steps: DiagramStep[]
  /** Only for `routes`: the short route drawn under the long one. */
  direct?: DiagramStep[]
  note?: string
}

export interface Art {
  src: string
  alt: string
}

export interface Project {
  slug: string
  title: string
  /** One plain line: what it is. Used in lists, cards and meta descriptions. */
  summary: string
  /** A few words for the homepage index: what kind of thing it is. */
  kind: string
  art: Art
  facts: Fact[]
  body: string[]
  links?: LinkOut[]
  diagram?: Diagram
  photos?: Photo[]
  /** Heading over the photos, if not "Photos". */
  photosTitle?: string
  /** Where the project is mentioned elsewhere on the site. */
  related?: { label: string; to: string }
  /** Extra words for search engines. */
  keywords?: string[]
}

export interface Role {
  id: string
  org: string
  role: string
  when: string
  where: string
  art: Art
  summary: string
  body?: string[]
  facts?: Fact[]
  photos?: Photo[]
  link?: { label: string; to: string }
}

export interface Study {
  id: string
  title: string
  org: string
  when: string
  text: string
  art?: Art
}
