/** Each page's code, loaded on demand; the keys are also used to fetch them all once the first page has settled. */
export const ROUTES = {
  home: () => import('./Home'),
  projects: () => import('./Projects'),
  project: () => import('./ProjectDetail'),
  experience: () => import('./Experience'),
  skills: () => import('./Skills'),
  photos: () => import('./Photos'),
  contact: () => import('./Contact'),
  notFound: () => import('./NotFound'),
}

/** The page a path will show, so its code can start downloading before React has rendered anything. */
export function routeFor(pathname: string): keyof typeof ROUTES {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (p === '/') return 'home'
  if (p === '/projects') return 'projects'
  if (p.startsWith('/projects/')) return 'project'
  if (p === '/experience' || p === '/about') return 'experience'
  if (p === '/skills') return 'skills'
  if (p === '/photos') return 'photos'
  if (p === '/contact') return 'contact'
  return 'notFound'
}
