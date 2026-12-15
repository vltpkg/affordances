// @affordances/astro/well-known: the route affordances() injects at /.well-known/affordances.json, on demand, so the
// site index reaches the middleware, which answers it first. without it, a production server answers a url no route
// matches with the prerendered 404 page, before any middleware runs
export const prerender = false

export const GET = () =>
  new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } })
