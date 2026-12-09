// Titles, descriptions, Open Graph and JSON-LD for every route, in one place.
// Used by the prerender script (server) and by the client after each navigation.

import { person, site } from './content/site'
import { projects, projectBySlug } from './content/projects'
import { roles, studies } from './content/experience'

export interface Head {
  title: string
  description: string
  path: string
  image: string
  imageAlt: string
  type: 'website' | 'profile' | 'article'
  noindex?: boolean
  jsonLd: Record<string, unknown>[]
}

export const redirects: [from: string, to: string][] = [
  ['/about', '/experience'],
  ['/projects/sleeptracket100', '/projects/sleeptracker100'],
  ['/projects/laserlane', '/projects'],
]

export const pagePaths = [
  '/',
  '/projects',
  '/experience',
  '/skills',
  '/photos',
  '/contact',
  '/ai',
]
export const indexablePaths = [
  ...pagePaths,
  ...projects.map(p => `/projects/${p.slug}`),
]

const abs = (path: string) =>
  path.startsWith('http') ? path : `${site.url}${path === '/' ? '' : path}`
const PERSON_ID = `${site.url}#person`

function clip(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`
}

function personLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': PERSON_ID,
    name: person.name,
    url: site.url,
    jobTitle: 'Mechanical engineering student',
    email: `mailto:${person.email}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: person.city,
      addressCountry: 'IE',
    },
    alumniOf: { '@type': 'CollegeOrUniversity', name: studies[0].org },
    sameAs: [person.linkedin, person.github],
    knowsAbout: [
      'Mechanical engineering',
      '3D printing',
      'Paste extrusion',
      'CAD',
      'Python',
    ],
  }
}

function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    url: site.url,
    name: person.name,
    inLanguage: 'en-IE',
    author: { '@id': PERSON_ID },
  }
}

function crumbs(items: [name: string, path: string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: abs(path),
    })),
  }
}

function page(
  type: string,
  path: string,
  title: string,
  description: string,
  extra: Record<string, unknown> = {}
) {
  return {
    '@context': 'https://schema.org',
    '@type': type,
    url: abs(path),
    name: title,
    description,
    inLanguage: 'en-IE',
    isPartOf: { '@type': 'WebSite', url: site.url },
    about: { '@id': PERSON_ID },
    ...extra,
  }
}

const suffix = (title: string) => `${title} | ${person.name}`

export function headFor(pathname: string): Head {
  const path = pathname.replace(/\/+$/, '') || '/'

  if (path === '/') {
    const title = `${person.name} | ${site.tagline}`
    return {
      title,
      description: site.description,
      path,
      image: '/og/home.jpg',
      imageAlt: `${person.name}: a white marble colonnade on a cliff above the Aegean`,
      type: 'profile',
      jsonLd: [
        personLd(),
        websiteLd(),
        page('ProfilePage', path, title, site.description, {
          mainEntity: { '@id': PERSON_ID },
        }),
      ],
    }
  }

  const simple: Record<
    string,
    [title: string, description: string, type: string]
  > = {
    '/projects': [
      'Projects',
      'Projects by Ruairí O’Flaherty: a 3D-printing shop, print automation software, An Post shipping for small shops, a Raspberry Pi sleep tracker and more.',
      'CollectionPage',
    ],
    '/experience': [
      'Experience',
      'Work and study: a paste-extrusion printer at SRLK in Aberdeen, Patch at Dogpatch Labs, site engineering with Walls Construction, and mechanical engineering at UCD.',
      'ProfilePage',
    ],
    '/skills': [
      'Skills',
      'CAD, 3D printing, electronics, software and site engineering, with the projects and jobs where each one was used.',
      'WebPage',
    ],
    '/photos': [
      'Photos',
      'Photos of 3D-printed work by Ruairí O’Flaherty: miniature vending machines, arcade models, props and keyrings.',
      'CollectionPage',
    ],
    '/contact': [
      'Contact',
      'Contact Ruairí O’Flaherty by email, on LinkedIn or on GitHub. Based in Dublin.',
      'ContactPage',
    ],
    '/ai': [
      'How I use AI',
      'How Ruairí O’Flaherty uses AI: an assistant that handles university admin, email and outreach, and the harness it runs on.',
      'WebPage',
    ],
  }

  if (simple[path]) {
    const [name, description, type] = simple[path]
    const title = suffix(name)
    const slug = path.slice(1)
    const extra: Record<string, unknown> =
      path === '/projects'
        ? {
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: projects.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: abs(`/projects/${p.slug}`),
                name: p.title,
              })),
            },
          }
        : path === '/experience'
          ? {
              mainEntity: { '@id': PERSON_ID },
              hasPart: roles.map(r => ({
                '@type': 'OrganizationRole',
                roleName: r.role,
                startDate: r.when,
                name: r.org,
              })),
            }
          : {}
    return {
      title,
      description: clip(description),
      path,
      image: `/og/${slug}.jpg`,
      imageAlt: `${name}, ${person.name}`,
      type: 'website',
      jsonLd: [
        page(type, path, title, description, extra),
        crumbs([
          ['Home', '/'],
          [name, path],
        ]),
      ],
    }
  }

  const m = path.match(/^\/projects\/([^/]+)$/)
  const project = m ? projectBySlug(m[1]) : undefined
  if (project) {
    const title = suffix(project.title)
    const description = clip(`${project.title}: ${project.summary}`)
    return {
      title,
      description,
      path,
      image: `/og/project-${project.slug}.jpg`,
      imageAlt: project.art.alt,
      type: 'article',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CreativeWork',
          name: project.title,
          description: project.summary,
          url: abs(path),
          image: abs(project.art.src),
          author: { '@id': PERSON_ID },
          keywords: project.keywords?.join(', '),
        },
        crumbs([
          ['Home', '/'],
          ['Projects', '/projects'],
          [project.title, path],
        ]),
      ],
    }
  }

  return {
    title: suffix('Page not found'),
    description:
      'This page does not exist. The projects, experience and contact details are a click away.',
    path,
    image: '/og/home.jpg',
    imageAlt: person.name,
    type: 'website',
    noindex: true,
    jsonLd: [],
  }
}

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** Head tags as HTML, for the prerendered pages. */
export function renderHead(h: Head): string {
  const url = abs(h.path)
  const robots = h.noindex
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large'
  const tags = [
    `<title>${esc(h.title)}</title>`,
    `<meta name="description" content="${esc(h.description)}" data-head="description" />`,
    `<meta name="robots" content="${robots}" data-head="robots" />`,
    h.noindex
      ? ''
      : `<link rel="canonical" href="${url}" data-head="canonical" />`,
    `<meta property="og:type" content="${h.type}" data-head="og:type" />`,
    `<meta property="og:site_name" content="${esc(person.name)}" />`,
    `<meta property="og:locale" content="${site.locale}" />`,
    `<meta property="og:title" content="${esc(h.title)}" data-head="og:title" />`,
    `<meta property="og:description" content="${esc(h.description)}" data-head="og:description" />`,
    `<meta property="og:url" content="${url}" data-head="og:url" />`,
    `<meta property="og:image" content="${abs(h.image)}" data-head="og:image" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(h.imageAlt)}" data-head="og:image:alt" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(h.title)}" data-head="twitter:title" />`,
    `<meta name="twitter:description" content="${esc(h.description)}" data-head="twitter:description" />`,
    `<meta name="twitter:image" content="${abs(h.image)}" data-head="twitter:image" />`,
    h.jsonLd.length
      ? `<script type="application/ld+json" data-head="jsonld">${JSON.stringify(h.jsonLd).replace(/</g, '\\u003c')}</script>`
      : '',
  ]
  return tags.filter(Boolean).join('\n    ')
}

/** Update the live document head after a client-side navigation. */
export function applyHead(h: Head): void {
  document.title = h.title
  const url = abs(h.path)
  const set = (key: string, attr: 'content' | 'href', value: string | null) => {
    const el = document.head.querySelector<HTMLElement>(`[data-head="${key}"]`)
    if (!el) return
    if (value === null) el.removeAttribute(attr)
    else el.setAttribute(attr, value)
  }
  set('description', 'content', h.description)
  set(
    'robots',
    'content',
    h.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'
  )
  set('canonical', 'href', url)
  set('og:type', 'content', h.type)
  set('og:title', 'content', h.title)
  set('og:description', 'content', h.description)
  set('og:url', 'content', url)
  set('og:image', 'content', abs(h.image))
  set('og:image:alt', 'content', h.imageAlt)
  set('twitter:title', 'content', h.title)
  set('twitter:description', 'content', h.description)
  set('twitter:image', 'content', abs(h.image))
  const ld = document.head.querySelector('[data-head="jsonld"]')
  if (ld) ld.textContent = JSON.stringify(h.jsonLd)
}
