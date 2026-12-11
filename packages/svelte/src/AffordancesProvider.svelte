<script lang="ts">
  import { createAffordancesClient } from '@affordances/client'
  import type { Delta } from '@affordances/protocol'
  import { untrack, type Snippet } from 'svelte'
  import { setAffordances } from './context.js'

  // the same props as @affordances/react's AffordancesProvider
  let {
    path,
    onDelta,
    confirm,
    children,
  }: {
    // the current page's path and query; change it on navigation so the graph and tools follow
    path: string
    // after every call, e.g. to refresh server-rendered UI and follow delta.redirect (sveltekit: refreshAll, goto)
    onDelta?: (delta: Delta) => void
    // asked before a `confirm` action runs; resolve true to go ahead. window.confirm by default
    confirm?: (message: string) => boolean | Promise<boolean>
    children?: Snippet
  } = $props()

  const ask = (message: string) => window.confirm(message)
  // a client per instance, so per request on the server, from the first props: the effects below follow later changes
  const client = untrack(() => createAffordancesClient({ path, onDelta, confirm: confirm ?? ask }))
  setAffordances(client)
  // effects don't run on the server, so the server render fetches nothing and registers no tools
  $effect(() => client.connect())
  $effect(() => client.setPath(path))
  // the latest handlers, without re-registering every tool
  $effect(() => client.setHandlers({ onDelta, confirm: confirm ?? ask }))
</script>

{@render children?.()}
