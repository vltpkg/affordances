import { useSyncExternalStore } from 'react'
import type { AffordancesState } from '@affordances/client'
import { getClient } from './client'

const none: AffordancesState = { graph: null, lastDelta: null }
const subscribe = (listener: () => void) => getClient().subscribe(listener)

// the client's graph and last delta, for an island: none on the server, then the client's once hydrated
export const useAffordances = () =>
  useSyncExternalStore(
    subscribe,
    () => getClient().get(),
    () => none,
  )

// this page's state: the server's at first (the island's props), then the graph's entities, which the client
// refetches after every call. the page's defineState returns the same shape the page rendered from
export const usePageState = <T>(initial: T): T => {
  const { graph } = useAffordances()
  return (graph?.entities as T | undefined) ?? initial
}
