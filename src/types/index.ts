export interface Person {
  name: string
  headline: string
  location?: string
  email: string
  phone?: string
  links: {
    github?: string
    linkedin?: string
    website?: string
    twitter?: string
  }
}

/** When something ran, in years (2024.5 is the start of July 2024); 'now' for ongoing. */
export type Span = [number, number | 'now']

export interface Photo {
  src: string
  alt: string
  caption?: string
}

export interface Education {
  institution: string
  degree: string
  dates: string
  span?: Span
  details?: string
  gpa?: string
  location?: string
}

export interface Experience {
  company: string
  role: string
  dates: string
  span?: Span
  location?: string
  /** One line for the homepage list; roles without one stay off the homepage. */
  summary?: string
  bullets: string[]
  photos?: Photo[]
  technologies?: string[]
  links?: {
    patch?: string
    website?: string
    linkedin?: string
  }
}

export interface CaseStudyStep {
  label: string
  title: string
  description: string
  status?: string
}

export interface CaseStudySection {
  eyebrow: string
  title: string
  body: string
  points?: string[]
}

export interface ProjectCaseStudy {
  variant: 'supply-chain' | 'system'
  eyebrow: string
  title: string
  introduction: string
  steps: CaseStudyStep[]
  sections: CaseStudySection[]
  closing?: {
    label: string
    text: string
  }
}

export interface Project {
  slug: string
  title: string
  description: string
  about?: string
  longDescription?: string
  highlights?: string[]
  gallery?: string[]
  tags: string[]
  repoUrl?: string
  liveUrl?: string
  image?: string
  /** Photo for the top of the project page; defaults to the first landscape gallery image */
  cover?: string
  imagePosition?: string
  featured?: boolean
  priority?: number
  caseStudy?: ProjectCaseStudy
  links?: {
    website?: string
    github?: string
    patch?: string
    tiktok?: string
    linkedin?: string
  }
}

export interface SkillShowcase {
  title: string
  description: string
  images: string[]
  tools: string[]
  imagePosition?: string
}

export interface Skills {
  showcases: SkillShowcase[]
}

export interface Award {
  title: string
  issuer: string
  date: string
  description?: string
}

export interface Certificate {
  title: string
  issuer: string
  date: string
  credentialId?: string
  credentialUrl?: string
}

export interface CVData {
  person: Person
  education: Education[]
  experience: Experience[]
  projects: Project[]
  skills: Skills
  awards?: Award[]
  certificates?: Certificate[]
}

export interface SEOProps {
  title?: string
  description?: string
  keywords?: string[]
  image?: string
  imageAlt?: string
  url?: string
  type?: 'website' | 'article' | 'profile'
  noindex?: boolean
  nofollow?: boolean
  locale?: string
  structuredData?: Record<string, unknown> | Record<string, unknown>[]
  publishedTime?: string
  modifiedTime?: string
}
