// @affordances/md/astro/endpoint: the route md()'s integration injects at /[...path].md, on demand, so an on-demand
// page's twin url reaches md's middleware, which answers it first. a url the middleware leaves alone (an excluded
// page, one md has no twin for) ends here, as the 404 it would be without md
export const prerender = false

export const ALL = () =>
  new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } })
