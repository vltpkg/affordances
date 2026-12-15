'use client'

import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react'
import { createAffordancesClient, type CallOptions } from '@affordances/client'
import type { Delta, Graph } from '@affordances/protocol'
import { ClientContext } from './client-context.ts'

export type AffordancesContext = {
  // this page's graph, or null while it loads or when the page has none
  graph: Graph | null
  // calls an action on this page as an agent would, confirming `confirm` actions with the person first. a person's own
  // control passes { via: 'ui' } instead, for UI mode (a server action's rules), where the page isn't on next's
  // server actions
  call: (action: string, input?: unknown, options?: CallOptions) => Promise<Delta>
  // the most recent call's delta, for the dev overlay
  lastDelta: Delta | null
  // refetches the graph, e.g. after a person changed the page through a form
  refresh: () => Promise<void>
}

const Context = createContext<AffordancesContext | null>(null)

export type AffordancesProviderProps = {
  children: React.ReactNode
  // the current page's path and query; change it on navigation so the graph and tools follow
  path: string
  // after every call, e.g. to refresh server-rendered UI and follow delta.redirect (next: router.refresh, router.push).
  // without it, a UI call's redirect is followed with location.assign
  onDelta?: (delta: Delta) => void
  // asked before a `confirm` action runs; resolve true to go ahead
  confirm?: (message: string) => boolean | Promise<boolean>
}

export const AffordancesProvider = ({
  children,
  path,
  onDelta,
  confirm = (message) => window.confirm(message),
}: AffordancesProviderProps) => {
  const [affordances] = useState(() => createAffordancesClient({ path, onDelta, confirm }))
  // the latest props, without re-registering every tool when a parent re-renders
  useEffect(() => affordances.setHandlers({ onDelta, confirm }))
  // loads the graph and registers its actions as WebMCP tools; unmounting unregisters them
  useEffect(() => affordances.connect(), [affordances])
  useEffect(() => affordances.setPath(path), [affordances, path])
  const { graph, lastDelta } = useSyncExternalStore(
    affordances.subscribe,
    affordances.get,
    affordances.get,
  )

  return (
    <ClientContext value={affordances}>
      <Context
        value={{
          graph,
          call: affordances.call,
          lastDelta,
          refresh: affordances.refresh,
        }}
      >
        {children}
      </Context>
    </ClientContext>
  )
}

export const useAffordances = () => {
  const context = use(Context)
  if (!context) throw new Error('useAffordances needs an <AffordancesProvider> above it')
  return context
}
