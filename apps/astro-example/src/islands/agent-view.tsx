import { MEDIA_TYPE } from '@affordances/protocol'
import { cn } from 'cn'
import { useEffect, useSyncExternalStore } from 'react'
import { JsonView } from '@affordances/ui/components/json-view'
import { Toggle } from '@affordances/ui/components/toggle'
import { getClient } from '@/lib/client'
import { useAffordances } from '@/lib/use-affordances'

// the TanStack example's Agent view, for islands: the toggle and the graph are two islands, so the switch lives in
// sessionStorage and on <html data-agent-view>, which the layout's inline script sets before paint and its css uses
// to hide the page. per tab, for the session: it survives navigation and reloads, not a new tab
const key = 'affordances-agent-view'
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    removeEventListener('storage', listener)
  }
}
const read = () => {
  try {
    return sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
const write = (on: boolean) => {
  try {
    sessionStorage.setItem(key, on ? '1' : '0')
  } catch {}
  document.documentElement.toggleAttribute('data-agent-view', on)
  for (const listener of listeners) listener()
}
const useAgentView = () => useSyncExternalStore(subscribe, read, () => false)

export const AgentViewToggle = () => {
  const on = useAgentView()
  return (
    <Toggle
      // a demo control, not part of the store: the bench hides it from the browser agent
      data-demo-only
      pressed={on}
      onPressedChange={write}
      className="h-7 px-2 font-pixel text-[13.16px] font-normal text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
    >
      Agent view
    </Toggle>
  )
}

// the same url, as the graph an agent gets; the page beside it is hidden by css while this shows
export const AgentView = () => {
  const on = useAgentView()
  const { graph, lastDelta } = useAffordances()
  // the client refetches after calls, not after a reload elsewhere, so refetch on open
  useEffect(() => {
    if (on)
      getClient()
        .refresh()
        .catch(() => {})
  }, [on])
  if (!on) return null
  const highlight = Object.keys(lastDelta?.changed ?? {}).map((entity) => `entities.${entity}`)

  return (
    <section
      aria-label="Agent view"
      className={cn(
        'min-w-0',
        'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 motion-safe:ease-out',
      )}
    >
      <div className="font-mono text-xs/5 text-muted-foreground">
        <p className="truncate">
          <span className="text-foreground">GET</span> {location.pathname + location.search}
        </p>
        <p>Accept: {MEDIA_TYPE}</p>
      </div>
      <div className="mt-4 min-h-24 overflow-x-auto rounded-lg border bg-illustration p-4 text-xs">
        {graph ? (
          <JsonView value={graph} highlight={highlight} />
        ) : (
          <p className="text-muted-foreground">No graph yet.</p>
        )}
      </div>
    </section>
  )
}
