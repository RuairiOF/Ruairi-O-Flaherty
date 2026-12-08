import { createRoot, hydrateRoot } from 'react-dom/client'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import { routes, routerFuture } from './routes'
import { setInitialTone } from './lib/tone'
import './styles/base.css'
import './styles/layout.css'
import './styles/marks.css'
import './styles/home.css'
import './styles/pages.css'

const router = createBrowserRouter(routes, { future: routerFuture })
setInitialTone(window.location.pathname)

const app = <RouterProvider router={router} future={{ v7_startTransition: true }} />
const root = document.getElementById('root')!
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
