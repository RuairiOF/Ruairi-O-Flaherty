import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ROUTES, routeFor } from './routes/loaders'
import './styles/base.css'
import './styles/chrome.css'
import './styles/parts.css'
import './styles/home.css'
import './styles/pages.css'

// start this page's code now, alongside React's first render
ROUTES[routeFor(window.location.pathname)]().catch(() => undefined)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
