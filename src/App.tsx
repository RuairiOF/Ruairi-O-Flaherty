import { Suspense, lazy, useEffect } from 'react'
import {
  BrowserRouter as Router,
  Navigate,
  Routes,
  Route,
  useLocation,
} from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { SkipToContent } from './components/SkipToContent'
import { ScrollToTop } from './components/ScrollToTop'

const loadHome = () => import('./routes/Home')
const loadProjects = () => import('./routes/Projects')
const loadProjectDetail = () => import('./routes/ProjectDetail')
const loadExperience = () => import('./routes/Experience')
const loadSkills = () => import('./routes/Skills')
const loadContact = () => import('./routes/Contact')
const loadPhotos = () => import('./routes/Photos')
const loadNotFound = () => import('./routes/NotFound')

const Home = lazy(() => loadHome().then(m => ({ default: m.Home })))
const Projects = lazy(() => loadProjects().then(m => ({ default: m.Projects })))
const ProjectDetail = lazy(() =>
  loadProjectDetail().then(m => ({ default: m.ProjectDetail }))
)
const Experience = lazy(() =>
  loadExperience().then(m => ({ default: m.Experience }))
)
const Skills = lazy(() => loadSkills().then(m => ({ default: m.Skills })))
const Contact = lazy(() => loadContact().then(m => ({ default: m.Contact })))
const Photos = lazy(() => loadPhotos().then(m => ({ default: m.Photos })))
const NotFound = lazy(() => loadNotFound().then(m => ({ default: m.NotFound })))

/**
 * Once the first page has settled, fetch the code for every other page in the
 * background, so moving between pages never waits on the network.
 */
function usePrefetchRoutes() {
  useEffect(() => {
    const all = [
      loadHome,
      loadProjects,
      loadProjectDetail,
      loadExperience,
      loadSkills,
      loadContact,
      loadPhotos,
    ]
    const run = () => all.forEach(load => load().catch(() => undefined))
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number
    }
    const id = window.setTimeout(
      () =>
        w.requestIdleCallback
          ? w.requestIdleCallback(run, { timeout: 4000 })
          : run(),
      1500
    )
    return () => window.clearTimeout(id)
  }, [])
}

/** While a page's code is still arriving, hold its space quietly. */
function RouteFallback() {
  return <div className="min-h-[70vh]" aria-busy="true" />
}

/** Routes that keep the site-wide navigation, footer and background. */
function SiteChrome() {
  return (
    <>
      <div className="site-shell relative min-h-screen flex flex-col overflow-x-hidden">
        <SkipToContent />
        <Navbar />

        <main id="main-content" className="flex-1">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:slug" element={<ProjectDetail />} />
              <Route path="/experience" element={<Experience />} />
              <Route path="/skills" element={<Skills />} />
              <Route path="/photos" element={<Photos />} />
              <Route path="/contact" element={<Contact />} />
              <Route
                path="/about"
                element={<Navigate to="/experience" replace />}
              />
              {/* renamed or removed projects */}
              <Route
                path="/projects/sleeptracket100"
                element={<Navigate to="/projects/sleeptracker100" replace />}
              />
              <Route
                path="/projects/laserlane"
                element={<Navigate to="/projects" replace />}
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>

        <Footer />
      </div>
    </>
  )
}

/**
 * The homepage brings its own navigation and footer, and sits outside the
 * overflow-hidden wrapper so its film can pin with position: sticky.
 */
function Shell() {
  const { pathname } = useLocation()
  if (pathname === '/') {
    return (
      <Suspense
        fallback={<div style={{ minHeight: '100vh', background: '#f5f4ef' }} />}
      >
        <Home />
      </Suspense>
    )
  }
  return <SiteChrome />
}

function App() {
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

export default App
