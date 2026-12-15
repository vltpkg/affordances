// sveltekit's routes as md reads them: $app/manifest's route ids in next's folder syntax. groups ((shop)) aren't in
// the url, a matcher ([id=integer]) is a param, an optional param ([[lang]]) is a route with it and one without, and a
// rest param ([...rest]) also matches no segment, as next's optional [[...rest]] does

// a route id's segment as next's, or each of the ways it can be there
const segments = (segment: string): (string | undefined)[] => {
  if (/^\(.*\)$/.test(segment)) return [undefined]
  const rest = /^\[\.\.\.(\w+)(?:=\w+)?\]$/.exec(segment)
  if (rest) return [`[[...${rest[1]}]]`]
  const optional = /^\[\[(\w+)(?:=\w+)?\]\]$/.exec(segment)
  if (optional) return [`[${optional[1]}]`, undefined]
  // a param, alone in its segment or with text around it (post-[id]), matches the whole segment
  const param = /\[(\w+)(?:=\w+)?\]/.exec(segment)
  return [param ? `[${param[1]}]` : segment]
}

// each route url a sveltekit route id stands for, in next's syntax
export const nextRoutes = (id: string): string[] => {
  let routes = ['']
  for (const segment of id.split('/').filter(Boolean)) {
    const ways = segments(segment)
    routes = routes.flatMap((route) =>
      ways.map((way) => (way === undefined ? route : `${route}/${way}`)),
    )
  }
  return [...new Set(routes.map((route) => route || '/'))]
}

// the app's pages and endpoints, from $app/manifest's routes: a route with a +server and no +page is an endpoint
export const appRoutes = (routes: { id: string; page: boolean; endpoint: boolean }[]) => {
  const pages = new Set<string>()
  const handlers = new Set<string>()
  for (const route of routes) {
    const into = route.page ? pages : route.endpoint ? handlers : undefined
    for (const url of into ? nextRoutes(route.id) : []) into!.add(url)
  }
  for (const url of pages) handlers.delete(url)
  return { pages: [...pages].toSorted(), handlers: [...handlers].toSorted() }
}
