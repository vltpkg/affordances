<script lang="ts">
  import { getAffordances } from '@affordances/svelte'
  import { page } from '$app/state'
  import type { Snippet } from 'svelte'
  import { agentView } from '#lib/agent-view.svelte.ts'

  // the same url, rendered for people or as the graph an agent gets (the TanStack example's frame). the page is
  // hidden, not unmounted, so it keeps its state while the graph shows
  let { children }: { children: Snippet } = $props()
  const affordances = getAffordances()
  // the browser only (sessionStorage), so the server always renders the page
  let mounted = $state(false)
  $effect(() => {
    mounted = true
  })
  const on = $derived(mounted && agentView.on)
  // the provider refetches after its own calls, not after a form action elsewhere, so refetch on open
  $effect(() => {
    if (on) affordances.refresh().catch(() => {})
  })
</script>

<div hidden={on}>{@render children()}</div>
{#if on}
  <section aria-label="Agent view" class="min-w-0">
    <div class="font-mono text-xs/5 text-muted-foreground">
      <p class="truncate">
        <span class="text-foreground">GET</span>
        {page.url.pathname + page.url.search}
      </p>
      <p>Accept: application/vnd.affordances+json</p>
    </div>
    <div class="mt-4 min-h-24 overflow-x-auto rounded-lg border bg-illustration p-4 text-xs">
      {#if affordances.graph}
        <pre class="font-mono">{JSON.stringify(affordances.graph, null, 2)}</pre>
      {:else}
        <p class="text-muted-foreground">No graph yet.</p>
      {/if}
    </div>
  </section>
{/if}
