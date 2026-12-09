import { Navigate, type RouteObject } from 'react-router-dom'
import { Layout } from './components/Layout'
import Home from './pages/Home'
import Projects from './pages/Projects'
import ProjectPage from './pages/Project'
import Experience from './pages/Experience'
import Skills from './pages/Skills'
import Photos from './pages/Photos'
import Contact from './pages/Contact'
import AI from './pages/AI'
import NotFound from './pages/NotFound'
import { redirects } from './seo'

// Every page of the site. Old addresses redirect (also as 301s in vercel.json); /study is a separate static page.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'projects', element: <Projects /> },
      { path: 'projects/:slug', element: <ProjectPage /> },
      { path: 'experience', element: <Experience /> },
      { path: 'skills', element: <Skills /> },
      { path: 'photos', element: <Photos /> },
      { path: 'contact', element: <Contact /> },
      { path: 'ai', element: <AI /> },
      ...redirects.map(([from, to]) => ({
        path: from.slice(1),
        element: <Navigate to={to} replace />,
      })),
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const routerFuture = {
  v7_relativeSplatPath: true,
  v7_fetcherPersist: true,
  v7_normalizeFormMethod: true,
  v7_partialHydration: true,
  v7_skipActionErrorRevalidation: true,
} as const
