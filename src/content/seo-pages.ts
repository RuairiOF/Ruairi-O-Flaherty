import { cvData, getAllProjects, siteConfig } from './cv'
import { galleryPhotos } from './photos'
import {
  createMetaDescription,
  dedupeKeywords,
  toAbsoluteUrl,
} from '../lib/seo'
import {
  buildBreadcrumbSchema,
  buildContactPageSchema,
  buildImageCollectionSchema,
  buildPersonSchema,
  buildProjectSchema,
  buildProjectsItemListSchema,
  buildSkillsItemListSchema,
  buildWebPageSchema,
  buildWebSiteSchema,
  type JsonLdSchema,
} from '../lib/structuredData'
import type { Project, SEOProps } from '../types'

export type SitemapChangeFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface SeoPageConfig extends SEOProps {
  path: string
  priority: number
  changefreq: SitemapChangeFrequency
  includeInSitemap?: boolean
  structuredData?: JsonLdSchema[]
}

const indexableProjects = getAllProjects().filter(
  project => !project.title.includes('[TODO') && !project.slug.includes('[TODO')
)

const allSkillTags = Array.from(
  new Set(cvData.skills.showcases.flatMap(showcase => showcase.tools))
).sort()

const commonKeywords = siteConfig.keywords

const createKeywords = (keywords: string[]): string[] =>
  dedupeKeywords([...commonKeywords, ...keywords])

export const staticSeoPages: SeoPageConfig[] = [
  {
    path: '/',
    title: '',
    description: createMetaDescription(
      `${cvData.person.name} is a mechanical engineering student at UCD in Dublin. This site covers projects, work experience and 3D printing.`
    ),
    keywords: createKeywords([
      cvData.person.name,
      'engineering portfolio',
      'dublin engineer',
    ]),
    image: '/og/home.jpg',
    imageAlt: `${cvData.person.name}, mechanical engineering student at UCD, Dublin`,
    type: 'profile',
    priority: 1,
    changefreq: 'weekly',
    structuredData: [
      buildPersonSchema(),
      buildWebSiteSchema(),
      buildWebPageSchema({
        path: '/',
        title: `${cvData.person.name} | Mechanical engineering`,
        description: siteConfig.description,
        image: '/images/branding/ruairipfp.webp',
        pageType: 'ProfilePage',
      }),
      buildBreadcrumbSchema([{ name: 'Home', path: '/' }]),
    ],
  },
  {
    path: '/projects',
    title: 'Projects',
    description: createMetaDescription(
      `Projects by ${cvData.person.name}, including EirPost, Printbot, direct importing, 3D printing and electronics.`
    ),
    keywords: createKeywords([
      'portfolio projects',
      'engineering projects',
      'startup projects',
      'hardware projects',
      'software projects',
    ]),
    type: 'website',
    priority: 0.9,
    changefreq: 'weekly',
    structuredData: [
      buildWebPageSchema({
        path: '/projects',
        title: `Projects | ${cvData.person.name}`,
        description: `Projects built by ${cvData.person.name}`,
        pageType: 'CollectionPage',
      }),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Projects', path: '/projects' },
      ]),
      buildProjectsItemListSchema(indexableProjects),
    ],
  },
  {
    path: '/experience',
    title: 'Experience',
    description: createMetaDescription(
      `${cvData.person.name}’s work experience and education, including UCD, EirPost and a construction placement.`
    ),
    keywords: createKeywords([
      'work experience',
      'engineering experience',
      'startup experience',
      'education background',
      'mechanical engineering student',
    ]),
    type: 'website',
    priority: 0.8,
    changefreq: 'monthly',
    structuredData: [
      buildWebPageSchema({
        path: '/experience',
        title: `Experience | ${cvData.person.name}`,
        description: `${cvData.person.name}’s professional and academic experience.`,
      }),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Experience', path: '/experience' },
      ]),
      buildPersonSchema(),
    ],
  },
  {
    path: '/skills',
    title: 'Skills',
    description: createMetaDescription(
      `${cvData.person.name}’s tools and experience in CAD, 3D printing, software, electronics and shop operations.`
    ),
    keywords: createKeywords([
      'engineering skills',
      'software skills',
      'manufacturing skills',
      'cad skills',
      'ai automation',
    ]),
    type: 'website',
    priority: 0.8,
    changefreq: 'monthly',
    structuredData: [
      buildWebPageSchema({
        path: '/skills',
        title: `Skills | ${cvData.person.name}`,
        description: `${cvData.person.name}’s core skills and tools.`,
        pageType: 'CollectionPage',
      }),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Skills', path: '/skills' },
      ]),
      buildSkillsItemListSchema(allSkillTags),
    ],
  },
  {
    path: '/photos',
    title: '3D printing photos',
    description: createMetaDescription(
      `Photos of 3D-printed products, prototypes and finished parts by ${cvData.person.name}.`
    ),
    keywords: createKeywords([
      '3d printing gallery',
      'manufacturing portfolio',
      'prototype gallery',
      'product design gallery',
    ]),
    type: 'website',
    priority: 0.7,
    changefreq: 'monthly',
    structuredData: [
      buildWebPageSchema({
        path: '/photos',
        title: `3D printing photos | ${cvData.person.name}`,
        description: `Photos of 3D-printed products and prototypes by ${cvData.person.name}.`,
        pageType: 'CollectionPage',
      }),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Photos', path: '/photos' },
      ]),
      buildImageCollectionSchema(
        'Photos',
        galleryPhotos.map(photo => photo.src)
      ),
    ],
  },
  {
    path: '/contact',
    title: 'Contact',
    description: createMetaDescription(
      `Email and links for ${cvData.person.name}, a mechanical engineering student at UCD.`
    ),
    keywords: createKeywords([
      'contact',
      'hire',
      'collaboration',
      'engineering collaboration',
    ]),
    type: 'website',
    priority: 0.7,
    changefreq: 'monthly',
    structuredData: [
      buildWebPageSchema({
        path: '/contact',
        title: `Contact | ${cvData.person.name}`,
        description: `How to contact ${cvData.person.name}.`,
        pageType: 'ContactPage',
      }),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Contact', path: '/contact' },
      ]),
      buildContactPageSchema('/contact'),
    ],
  },
  {
    path: '/404',
    title: 'Page not found',
    description: 'The page you are looking for could not be found.',
    noindex: true,
    nofollow: true,
    includeInSitemap: false,
    priority: 0.1,
    changefreq: 'yearly',
  },
]

function buildProjectSeoPage(project: Project): SeoPageConfig {
  // The short summary is written to stand alone; the long write-up gets cut
  // mid-sentence when shortened to a meta description.
  const description = createMetaDescription(project.description)
  const title = project.title

  return {
    path: `/projects/${project.slug}`,
    title,
    description,
    keywords: createKeywords([
      ...project.tags,
      project.title,
      'project write-up',
      'portfolio project',
    ]),
    image: `/og/${project.slug}.jpg`,
    imageAlt: `${project.title}: ${project.description}`,
    url: toAbsoluteUrl(`/projects/${project.slug}`, siteConfig.url),
    type: 'article',
    priority: 0.75,
    changefreq: 'monthly',
    structuredData: [
      buildWebPageSchema({
        path: `/projects/${project.slug}`,
        title: `${project.title} | ${cvData.person.name}`,
        description,
        image: project.image,
      }),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Projects', path: '/projects' },
        { name: project.title, path: `/projects/${project.slug}` },
      ]),
      buildProjectSchema(project),
    ],
  }
}

export const projectSeoPages: SeoPageConfig[] = indexableProjects.map(project =>
  buildProjectSeoPage(project)
)

export function getStaticSeoPage(path: string): SeoPageConfig | undefined {
  return staticSeoPages.find(page => page.path === path)
}

export function getProjectSeoPage(slug: string): SeoPageConfig | undefined {
  return projectSeoPages.find(page => page.path === `/projects/${slug}`)
}

export function getAllIndexableSeoPages(): SeoPageConfig[] {
  return [
    ...staticSeoPages.filter(page => page.includeInSitemap !== false),
    ...projectSeoPages,
  ]
}
