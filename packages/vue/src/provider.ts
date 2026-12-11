import {
  createAffordancesClient,
  type AffordancesClient,
  type CallOptions,
} from '@affordances/client'
import type { Delta, Graph } from '@affordances/protocol'
import {
  defineComponent,
  inject,
  onMounted,
  onUnmounted,
  provide,
  shallowReadonly,
  shallowRef,
  watch,
  watchEffect,
  type InjectionKey,
  type PropType,
  type ShallowRef,
  type SlotsType,
  type VNodeChild,
} from 'vue'

export type AffordancesContext = {
  // this page's graph, or null while it loads or when the page has none
  graph: Readonly<ShallowRef<Graph | null>>
  // the most recent call's delta, for the dev overlay
  lastDelta: Readonly<ShallowRef<Delta | null>>
  // calls an action on this page as an agent would, confirming `confirm` actions with the person first. a person's own
  // control passes { via: 'ui' } instead, for UI mode (a server action's rules), on an action declared ui: true
  call: (action: string, input?: unknown, options?: CallOptions) => Promise<Delta>
  // refetches the graph, e.g. after a person changed the page through a form
  refresh: () => Promise<void>
}

export type AffordancesProviderProps = {
  // the current page's path and query; change it on navigation so the graph and tools follow
  path: string
  // after every call, e.g. to refresh server-rendered UI and follow delta.redirect (nuxt: refreshNuxtData, navigateTo)
  onDelta?: (delta: Delta) => void
  // asked before a `confirm` action runs; resolve true to go ahead
  confirm?: (message: string) => boolean | Promise<boolean>
}

const AFFORDANCES: InjectionKey<AffordancesContext> = Symbol('affordances')
// the provider's client, for the dev overlay; not exported from the package
export const CLIENT: InjectionKey<AffordancesClient> = Symbol('affordances.client')

const ask = (message: string) => window.confirm(message)

// the same component and props as @affordances/react's: a client per instance, so per request on the server. it
// subscribes and connects only once mounted, in the browser, so the server render does no fetching and registers nothing
export const AffordancesProvider = defineComponent({
  name: 'AffordancesProvider',
  props: {
    path: { type: String, required: true },
    onDelta: Function as PropType<(delta: Delta) => void>,
    confirm: Function as PropType<(message: string) => boolean | Promise<boolean>>,
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const client = createAffordancesClient({
      path: props.path,
      onDelta: props.onDelta,
      confirm: props.confirm ?? ask,
    })
    // the graph is replaced whole on every load, never changed in place, so a shallow ref is exact
    const graph = shallowRef(client.get().graph)
    const lastDelta = shallowRef(client.get().lastDelta)
    let stop: (() => void) | undefined
    let disconnect: (() => void) | undefined
    onMounted(() => {
      stop = client.subscribe((state) => {
        graph.value = state.graph
        lastDelta.value = state.lastDelta
      })
      disconnect = client.connect()
    })
    onUnmounted(() => {
      stop?.()
      disconnect?.()
    })
    watch(
      () => props.path,
      (path) => client.setPath(path),
    )
    // the latest handlers, without re-registering every tool
    watchEffect(() => client.setHandlers({ onDelta: props.onDelta, confirm: props.confirm ?? ask }))
    provide(AFFORDANCES, {
      graph: shallowReadonly(graph),
      lastDelta: shallowReadonly(lastDelta),
      call: client.call,
      refresh: client.refresh,
    })
    provide(CLIENT, client)
    return () => slots.default?.()
  },
})

// the page's graph, the last delta, call and refresh. like inject, only in a component's setup
export const useAffordances = (): AffordancesContext => {
  const context = inject(AFFORDANCES, null)
  if (!context) throw new Error('useAffordances needs an <AffordancesProvider> above it')
  return context
}
