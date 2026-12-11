import { createSubscriber } from 'svelte/reactivity'

// the Agent view switch (the TanStack example's): per tab, for the session, so it survives navigation and reloads but
// not a new tab. a getter read in a template follows it; storage events cover another component writing it
const key = 'affordances-agent-view'
const listeners = new Set<() => void>()
const subscribe = createSubscriber((update) => {
  listeners.add(update)
  addEventListener('storage', update)
  return () => {
    listeners.delete(update)
    removeEventListener('storage', update)
  }
})

export const agentView = {
  get on() {
    subscribe()
    try {
      return sessionStorage.getItem(key) === '1'
    } catch {
      return false
    }
  },
  set on(next: boolean) {
    try {
      sessionStorage.setItem(key, next ? '1' : '0')
    } catch {}
    for (const listener of listeners) listener()
  },
}
