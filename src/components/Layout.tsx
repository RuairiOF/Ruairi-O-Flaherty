import { useEffect } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { applyHead, headFor } from '../seo'
import { scheduleTone } from '../lib/tone'

/** Every page: skip link, the navbar, the page, and the plotter line used by page transitions. */
export function Layout() {
  const location = useLocation()

  useEffect(() => {
    applyHead(headFor(location.pathname))
    scheduleTone()
  }, [location.pathname])

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Navbar />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <div className="plotter" aria-hidden="true" />
      <ScrollRestoration />
    </>
  )
}
