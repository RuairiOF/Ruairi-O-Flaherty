import { useEffect } from 'react'
import { useIsoLayoutEffect } from '../lib/iso'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { applyHead, headFor } from '../seo'
import { scheduleTone } from '../lib/tone'
import { resetSmooth, startSmooth, stopSmooth } from '../lib/smooth'
import { watchMorphs } from '../lib/morph'

/** Every page: skip link, the navbar, the page, and the plotter line used by page transitions. */
export function Layout() {
  const location = useLocation()

  useEffect(() => {
    applyHead(headFor(location.pathname))
    scheduleTone()
  }, [location.pathname])

  // Smooth wheel scrolling for the life of the app.
  useEffect(() => {
    startSmooth()
    const unwatch = watchMorphs()
    return () => {
      stopSmooth()
      unwatch()
    }
  }, [])

  // The router has just put the page where it belongs (top, a hash, or a restored position): stop any glide
  // that was heading somewhere on the previous page.
  useIsoLayoutEffect(() => {
    resetSmooth()
  }, [location.key])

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
