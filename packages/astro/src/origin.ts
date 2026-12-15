// the site's own origin, as the middleware compares a page's Origin with it: affordances({ origin }), then
// AFFORDANCES_ORIGIN (read as the server runs, so a deploy can set it), then astro.config's site. only the site's origin
// counts: a site with a base path (https://shop.example/docs) is https://shop.example. origin: false ignores AFFORDANCES_
// ORIGIN and site, so ui mode compares with the request's url, as on a host whose preview urls change with each deploy
export const originOf = (
  given: string | string[] | false | undefined,
  site: string | undefined,
  env: string | undefined,
): string | string[] | undefined => {
  if (given === false) return undefined
  if (given !== undefined) return given
  if (env) return env
  return site ? new URL(site).origin : undefined
}
