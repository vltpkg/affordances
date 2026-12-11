// the example apps the suite runs against, and what each one has so far. a spec skips what an app doesn't have yet,
// so each framework's suite grows as its packets land
export type Feature =
  // md: twins, Accept negotiation, the Link header, llms.txt and llms-full.txt
  | 'md'
  // a page whose server render redirects without the cookie member=1, and whose twin md gates the same way
  | 'members'
  // the page graph at each page's url, and actions called there
  | 'graph'
  // a person's controls call actions declared ui: true in UI mode
  | 'ui'
  // the page registers its actions as WebMCP tools
  | 'webmcp'
  // search results render on the server, so search works with JavaScript off
  | 'ssr-search'
  // the example's Agent view: a switch that shows the page's graph in place of the page
  | 'agent-view'
  // a person's controls are the framework's own form actions (native forms, with or without JS), not UI-mode calls
  | 'form-actions'
  // read-only storefront routes (/api/storefront/*) for what a page shows beyond its state
  | 'storefront'

export type App = {
  // the workspace directory, from the repo root
  dir: string
  // the port its production server listens on here (E2E_PORT overrides it)
  port: number
  features: Feature[]
  // pages rendered per request, and pages prerendered at build (a prerendered page has no Accept or Link)
  onDemand: string[]
  prerendered: string[]
  // the origin the app configured as its own, where md's llms files use it (written at build, they can't know the
  // serving port). without one, every absolute link in them must be on the origin the suite serves the app on
  canonicalOrigin?: string
  // an origin the app configured itself (astro's site, md's site option), which build-time output such as a
  // prerendered twin may name. any other localhost, 127.0.0.1 or sveltekit-prerender origin there is a bug
  configuredOrigin?: string
}

export const apps: Record<string, App> = {
  'tanstack-start': {
    dir: 'apps/tanstack-start-example',
    port: 4410,
    features: ['md', 'members', 'graph', 'ui', 'webmcp', 'ssr-search', 'agent-view'],
    onDemand: ['/', '/products/heavyweight-tee', '/cart'],
    prerendered: [],
  },
  astro: {
    dir: 'apps/astro-example',
    port: 4411,
    features: ['md', 'members', 'graph', 'ui', 'webmcp', 'ssr-search', 'agent-view'],
    onDemand: ['/', '/cart', '/account/orders', '/products/heavyweight-tee'],
    prerendered: ['/pages/about'],
    // astro.config's site: build-time output (the prerendered twins) may name it
    configuredOrigin: 'http://localhost:3003',
  },
  sveltekit: {
    dir: 'apps/sveltekit-example',
    port: 4412,
    features: [
      'md',
      'members',
      'ssr-search',
      'graph',
      'ui',
      'webmcp',
      'form-actions',
      'agent-view',
    ],
    onDemand: ['/', '/products/heavyweight-tee', '/cart'],
    prerendered: ['/pages/about'],
  },
  nuxt: {
    dir: 'apps/nuxt-example',
    port: 4413,
    features: ['md', 'members', 'ssr-search', 'graph', 'ui', 'webmcp', 'storefront', 'agent-view'],
    onDemand: ['/', '/products/heavyweight-tee', '/cart'],
    prerendered: ['/pages/about'],
    // md's module option site, in nuxt.config: build-time output (the prerendered twins) may name it
    configuredOrigin: 'http://localhost:3006',
    // md's own site option comes before AFFORDANCES_ORIGIN on every framework, so md/nuxt's llms links name it
    canonicalOrigin: 'http://localhost:3006',
  },
}

export const appName = process.env.E2E_APP ?? ''

export const app = (): App => {
  const found = apps[appName]
  if (!found) throw new Error(`set E2E_APP to one of: ${Object.keys(apps).join(', ')}`)
  return found
}

export const has = (feature: Feature) => app().features.includes(feature)
