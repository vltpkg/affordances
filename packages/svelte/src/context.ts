import type { AffordancesClient, CallOptions } from '@affordances/client'
import type { Delta, Graph } from '@affordances/protocol'
import { createContext } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'

export type Affordances = {
  // this page's graph, or null while it loads or when the page has none. reactive where it's read in a template or
  // an effect; a plain read (in an event handler) doesn't subscribe
  readonly graph: Graph | null
  // the most recent call's delta, for the dev overlay
  readonly lastDelta: Delta | null
  // calls an action on this page as an agent would, confirming `confirm` actions with the person first. a person's own
  // control passes { via: 'ui' } instead, for UI mode (a server action's rules), on an action declared ui: true
  call: (action: string, input?: unknown, options?: CallOptions) => Promise<Delta>
  // refetches the graph, e.g. after a person changed the page through a form
  refresh: () => Promise<void>
  // svelte's store contract, for $affordances: its value is { graph, lastDelta }, so call is always affordances.call
  subscribe: (
    listener: (state: { graph: Graph | null; lastDelta: Delta | null }) => void,
  ) => () => void
}

// svelte's typed context, so a get finds only this provider's value
const [getView, setView] = createContext<Affordances>()
const [getAffordancesClient, setClient] = createContext<AffordancesClient>()

// the client, read through getters that follow it, with createSubscriber: svelte's way to observe external state
const view = (client: AffordancesClient): Affordances => {
  const subscribe = createSubscriber((update) => client.subscribe(() => update()))
  return {
    get graph() {
      subscribe()
      return client.get().graph
    },
    get lastDelta() {
      subscribe()
      return client.get().lastDelta
    },
    call: client.call,
    refresh: client.refresh,
    subscribe: (listener) =>
      client.subscribe(({ graph, lastDelta }) => listener({ graph, lastDelta })),
  }
}

// the provider's: per component tree, so nothing is shared between requests on the server
export const setAffordances = (client: AffordancesClient) => {
  setView(view(client))
  setClient(client)
}

// svelte's missing_context error, named for this package; any other error (a call outside initialisation) as it is
const found = <T>(get: () => T, message: string): T => {
  try {
    return get()
  } catch (error) {
    if (error instanceof Error && error.message.includes('missing_context'))
      throw new Error(message, { cause: error })
    throw error
  }
}

// the page's graph, the last delta, call and refresh. like getContext, only during a component's initialisation
export const getAffordances = (): Affordances =>
  found(getView, 'getAffordances needs an <AffordancesProvider> above it')

// the provider's client, for the dev overlay; not exported from the package
export const getClient = (): AffordancesClient =>
  found(getAffordancesClient, '<AffordancesDevtools> needs an <AffordancesProvider> above it')
