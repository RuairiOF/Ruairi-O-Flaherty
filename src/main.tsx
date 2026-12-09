import { createRoot, hydrateRoot } from 'react-dom/client'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import { routes, routerFuture } from './routes'
import { setInitialTone } from './lib/tone'
import 'lenis/dist/lenis.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/marks.css'
import './styles/home.css'
import './styles/pages.css'

const router = createBrowserRouter(routes, { future: routerFuture })
setInitialTone(window.location.pathname)

const app = (
  <RouterProvider router={router} future={{ v7_startTransition: true }} />
)
// Hydrate the prerendered page when it is the page for this address (404.html serves any unknown one);
// otherwise render from scratch.
const root = document.getElementById('root')!
const trim = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p)
const pre = root.dataset.path
if (
  root.firstElementChild &&
  (pre === '*' || (pre && trim(pre) === trim(window.location.pathname)))
) {
  hydrateRoot(root, app)
} else {
  root.textContent = ''
  createRoot(root).render(app)
}
