// Who the site is about, and the pieces every page shares (navbar, closing section, SEO defaults).
// Plain wording only: no em dashes, sentence case, British and Irish spelling.

export const person = {
  name: 'Ruairí O’Flaherty',
  firstName: 'Ruairí',
  email: 'ruairioflaherty1@gmail.com',
  city: 'Dublin',
  country: 'Ireland',
  coordinates: '53.35° N, 6.26° W',
  linkedin: 'https://www.linkedin.com/in/ruairioflaherty/',
  linkedinLabel: 'in/ruairioflaherty',
  github: 'https://github.com/RuairiOF',
  githubLabel: 'RuairiOF',
} as const

export const site = {
  url: 'https://www.ruairioflaherty.ie',
  title: person.name,
  tagline: 'Mechanical engineering',
  description:
    'Ruairí O’Flaherty, mechanical engineering student at UCD in Dublin. Projects, work experience and 3D printing.',
  locale: 'en_IE',
  themeColor: '#f4f3ef',
} as const

export interface NavItem {
  label: string
  to: string
}

/** The one navbar, used on every page. */
export const nav: NavItem[] = [
  { label: 'Projects', to: '/projects' },
  { label: 'Experience', to: '/experience' },
  { label: 'Skills', to: '/skills' },
  { label: 'Photos', to: '/photos' },
  { label: 'Contact', to: '/contact' },
]

/** Footer links: the main pages plus the short AI page. */
export const footerLinks: NavItem[] = [
  { label: 'Projects', to: '/projects' },
  { label: 'Experience', to: '/experience' },
  { label: 'Skills', to: '/skills' },
  { label: 'Photos', to: '/photos' },
  { label: 'How I use AI', to: '/ai' },
]

export const closing = {
  label: 'Contact',
  heading: 'Email is the best way to reach me.',
  footnote: 'Mechanical engineering, UCD',
}
