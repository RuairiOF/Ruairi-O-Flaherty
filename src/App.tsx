import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ScrollToTop } from './components/ScrollToTop'
import { SiteNav } from './components/SiteNav'
import { SiteFooter } from './components/SiteFooter'
import { ROUTES } from './routes/loaders'

const Home = lazy(() => ROUTES.home().then((m) => ({ default: m.Home })))
const Projects = lazy(() => ROUTES.projects().then((m) => ({ default: m.Projects })))
const ProjectDetail = lazy(() => ROUTES.project().then((m) => ({ default: m.ProjectDetail })))
const Experience = lazy(() => ROUTES.experience().then((m) => ({ default: m.Experience })))
const Skills = lazy(() => ROUTES.skills().then((m) => ({ default: m.Skills })))
const Photos = lazy(() => ROUTES.photos().then((m) => ({ default: m.Photos })))
const Contact = lazy(() => ROUTES.contact().then((m) => ({ default: m.Contact })))
const NotFound = lazy(() => ROUTES.notFound().then((m) => ({ default: m.NotFound })))

/**
 * Once the first page has settled, fetch the code for every other page in the
 * background, so moving between pages never waits on the network.
 */
function usePrefetchRoutes() {
  useEffect(() => {
    const run = () => Object.values(ROUTES).forEach((load) => load().catch(() => undefined))
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    const id = window.setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 3000 }) : run()), 1200)
    return () => window.clearTimeout(id)
  }, [])
}

/** The same navigation bar and footer on every page; the homepage's film clears the bar while it plays. */
function Shell() {
  const { pathname } = useLocation()
  const home = pathname === '/'
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <SiteNav film={home} />
      <main id="main" tabIndex={-1} className={home ? 'main main--home' : 'main page'}>
        <Suspense fallback={<div className="route-wait" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:slug" element={<ProjectDetail />} />
            <Route path="/experience" element={<Experience />} />
            <Route path="/skills" element={<Skills />} />
            <Route path="/photos" element={<Photos />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/about" element={<Navigate to="/experience" replace />} />
            {/* renamed or removed projects */}
            <Route path="/projects/sleeptracket100" element={<Navigate to="/projects/sleeptracker100" replace />} />
            <Route path="/projects/laserlane" element={<Navigate to="/projects" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <SiteFooter />
    </>
  )
}

export default function App() {
  usePrefetchRoutes()
  return (
    // Keep the current page on screen until the next one is ready, instead of
    // flashing an empty page while its code loads.
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ScrollToTop />
      <Shell />
    </Router>
  )
}
