import { renderToString } from 'react-dom/server'
import {
  StaticRouterProvider,
  createStaticHandler,
  createStaticRouter,
} from 'react-router-dom/server'
import { routes, routerFuture } from './routes'
import { headFor, renderHead } from './seo'
import { setInitialTone } from './lib/tone'
import { site } from './content/site'

export { indexablePaths } from './seo'

/** Render one route to HTML for the static build. */
export async function render(
  path: string
): Promise<{ html: string; head: string }> {
  const handler = createStaticHandler(routes, { future: routerFuture })
  const context = await handler.query(new Request(`${site.url}${path}`))
  if (context instanceof Response)
    throw new Error(`${path} redirects; it should not be prerendered`)
  const router = createStaticRouter(handler.dataRoutes, context, {
    future: routerFuture,
  })
  setInitialTone(path)
  const html = renderToString(
    <StaticRouterProvider router={router} context={context} hydrate={false} />
  )
  return { html, head: renderHead(headFor(path)) }
}
