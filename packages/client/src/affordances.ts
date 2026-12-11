import { MEDIA_TYPE, type Delta, type Graph } from '@affordances/protocol'
import { getModelContext } from './model-context.ts'

export type AffordancesState = {
  // this page's graph, or null while it loads or when the page has none
  graph: Graph | null
  // the most recent call's delta, for the dev overlay
  lastDelta: Delta | null
}

export type CallOptions = {
  // 'ui' when a person's own control calls the action: it asks the endpoint for UI mode, which a same-origin browser
  // call gets (a Next server action's rules: no expose, guard, confirm or rate limit). it only asks; the server decides,
  // and says which mode ran. never sent by a WebMCP tool, which is an agent
  via?: 'ui'
  // the page whose action this is: the current page by default. for a control every page shows, such as a footer's
  // signup, whose action lives on one route ('/')
  path?: string
}

export type AffordancesHandlers = {
  // after every call, e.g. to refresh server-rendered UI and follow delta.redirect (next: router.refresh, router.push).
  // without it, a UI call's redirect is followed with location.assign, as a server action's would be
  onDelta?: (delta: Delta) => void
  // asked before a `confirm` action runs; resolve true to go ahead. window.confirm by default
  confirm?: (message: string) => boolean | Promise<boolean>
}

export type AffordancesClientOptions = AffordancesHandlers & {
  // the current page's path and query; change it with setPath on navigation so the graph and tools follow
  path: string
  // where the page's graph and calls go: the page's own url by default. for a page the server can't answer at its url
  // (a prerendered one), map it to a url that can
  endpoint?: (path: string) => string
}

export type AffordancesClient = {
  // the current state; the same object until it changes
  get: () => AffordancesState
  // called now with the current state, then on every change; returns the unsubscribe
  subscribe: (listener: (state: AffordancesState) => void) => () => void
  // calls an action on this page as an agent would, confirming `confirm` actions with the person first
  call: (action: string, input?: unknown, options?: CallOptions) => Promise<Delta>
  // refetches the graph, e.g. after a person changed the page through a form
  refresh: () => Promise<void>
  setPath: (path: string) => void
  // replaces both handlers, e.g. when a component's props change; registered tools pick them up without re-registering
  setHandlers: (handlers: AffordancesHandlers) => void
  // loads the graph and registers every available action as a WebMCP tool, again whenever the graph changes, until
  // the returned function is called. nothing touches the network or the DOM before this, so it's safe during SSR
  connect: () => () => void
}

const ask = (message: string) => window.confirm(message)

// a bundler replaces process.env.NODE_ENV in a production build; unbundled, there's no process, which counts as dev
const development = () => {
  try {
    return process.env.NODE_ENV !== 'production'
  } catch {
    return true
  }
}

// where a page is: the browser's own origin, or, with no location (a test, a server), a stand-in one
const here = () => (typeof location === 'undefined' ? 'http://site.invalid' : location.origin)

// a page a call names: resolved as the url parser resolves it, and refused unless it lands on this site. the string must
// start with / and hold no backslash or control character, so nothing depends on what the parser drops or rewrites
// (it reads \ as /, and strips tabs and line breaks, so /<tab>/host is //host). what's sent is the resolved path
// and query, never the string itself
const onThisSite = (path: string) => {
  const refuse = () => {
    throw new TypeError(
      `call's path must be a path on this site, starting with /: ${JSON.stringify(path)}`,
    )
  }
  // oxlint-disable-next-line no-control-regex -- the control characters are what this refuses
  if (!path.startsWith('/') || /[\\\u0000-\u001f\u007f]/.test(path)) return refuse()
  let url: URL
  try {
    url = new URL(path, here())
  } catch {
    return refuse()
  }
  // the parser normalizes dot segments after the origin is fixed, so /.//host keeps this origin with the pathname
  // //host, which fetch reads as another host
  return url.origin === here() && !url.pathname.startsWith('//')
    ? url.pathname + url.search
    : refuse()
}

// where a call to a named page goes, after the app's endpoint mapping: it must still be this site
const sameOrigin = (target: string, path: string) => {
  let origin: string | undefined
  try {
    origin = new URL(target, here()).origin
  } catch {}
  if (origin !== here())
    throw new TypeError(
      `call's path must be a path on this site, starting with /: ${JSON.stringify(path)}`,
    )
  return target
}

// a redirect the client follows on its own: http(s) only, relative or absolute; any other scheme is left unfollowed
const isWeb = (url: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(url, here()).protocol)
  } catch {
    return false
  }
}

// the endpoint answers both modes in the same shapes, and says in a header which one ran
const post = async (url: string, body: object, { via }: CallOptions) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': MEDIA_TYPE,
      accept: MEDIA_TYPE,
      ...(via && { 'x-affordances-via': via }),
    },
    body: JSON.stringify(body),
  })
  return { delta: (await response.json()) as Delta, ran: response.headers.get('x-affordances-via') }
}

export const createAffordancesClient = ({
  path: initialPath,
  endpoint = (path) => path,
  ...initialHandlers
}: AffordancesClientOptions): AffordancesClient => {
  let path = initialPath
  let { onDelta, confirm = ask } = initialHandlers
  let state: AffordancesState = { graph: null, lastDelta: null }
  const listeners = new Set<(state: AffordancesState) => void>()
  // the load in flight, aborted by the next one, so a slow response for an earlier path never lands
  let loading: AbortController | undefined
  // the live tool registrations: aborting unregisters every one
  let tools: AbortController | undefined
  let connected = false
  let warned = false

  const set = (next: Partial<AffordancesState>) => {
    state = { ...state, ...next }
    for (const listener of listeners) listener(state)
    if ('graph' in next) register()
  }

  const load = async () => {
    loading?.abort()
    const controller = (loading = new AbortController())
    const response = await fetch(endpoint(path), {
      headers: { accept: MEDIA_TYPE },
      signal: controller.signal,
    })
    const isGraph = response.ok && response.headers.get('content-type')?.includes(MEDIA_TYPE)
    const graph = isGraph ? ((await response.json()) as Graph) : null
    if (!controller.signal.aborted) set({ graph })
  }

  const call = async (action: string, input?: unknown, options: CallOptions = {}) => {
    // the page this call is for, fixed now: a person who navigates while deciding approved this page's action, not the
    // next one's. a named page is sent as what it resolves to on this site, never as the string it was given
    const url =
      options.path === undefined
        ? endpoint(path)
        : sameOrigin(endpoint(onThisSite(options.path)), options.path)
    const ui = options.via === 'ui'
    let { delta, ran } = await post(url, { action, input }, options)
    // a UI call never confirms: UI mode doesn't ask, and a call the server ran under agent rules instead is a
    // misconfiguration to fix, not a prompt to answer
    if (ui && ran === 'agent' && !warned && development()) {
      warned = true
      console.warn(
        `[affordances] ${action}: the endpoint ran a UI call under agent rules (UI mode wasn't admitted), and the server log says why. Behind a proxy that rewrites Host, configure the site's public origin; where one is configured, it must be the origin this page was served from.`,
      )
    }
    if (!ui && delta.error?.code === 'confirm_required' && (await confirm(delta.error.message)))
      ({ delta } = await post(url, { action, input, confirm: true }, options))
    set({ lastDelta: delta })
    if (onDelta) onDelta(delta)
    else if (ui && delta.redirect && isWeb(delta.redirect)) location.assign(delta.redirect)
    await load().catch(() => {})
    return delta
  }

  // every available action on the page becomes a WebMCP tool, replacing the last graph's
  const register = () => {
    tools?.abort()
    tools = undefined
    const modelContext = getModelContext()
    if (!connected || !modelContext || !state.graph) return
    const controller = (tools = new AbortController())
    for (const action of state.graph.actions) {
      if (!action.available) continue
      try {
        Promise.resolve(
          modelContext.registerTool(
            {
              name: action.name,
              description: action.description,
              inputSchema: action.input,
              annotations: {
                readOnlyHint: action.readOnly ?? false,
                consequentialHint: action.expose === 'confirm',
              },
              execute: async (input) => JSON.stringify(await call(action.name, input)),
            },
            { signal: controller.signal },
          ),
        ).catch(() => {})
      } catch {
        // a tool the browser refused (e.g. a name it already has) shouldn't stop the rest
      }
    }
  }

  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      listener(state)
      return () => void listeners.delete(listener)
    },
    call,
    refresh: load,
    setHandlers: (handlers) => {
      ;({ onDelta, confirm = ask } = handlers)
    },
    setPath: (next) => {
      if (next === path) return
      path = next
      if (connected) load().catch(() => {})
    },
    connect: () => {
      connected = true
      load().catch(() => {})
      register()
      return () => {
        connected = false
        loading?.abort()
        register()
      }
    },
  }
}
