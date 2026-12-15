<script setup lang="ts">
import { useAffordances } from '@affordances/vue'

// the same url, rendered for people or as the graph an agent gets (the TanStack example's frame). the page is hidden,
// not unmounted, so it keeps its state while the graph shows
const { on } = useAgentView()
const { graph, refresh } = useAffordances()
const route = useRoute()
// the provider refetches after its own calls, not after a reload elsewhere, so refetch on open
watch(on, (open) => {
  if (open) refresh().catch(() => {})
})
</script>

<template>
  <div :hidden="on"><slot /></div>
  <section v-if="on" aria-label="Agent view" class="min-w-0">
    <div class="font-mono text-xs/5 text-muted-foreground">
      <p class="truncate">
        <span class="text-foreground">GET</span> {{ route.fullPath.split('#')[0] }}
      </p>
      <p>Accept: application/vnd.affordances+json</p>
    </div>
    <div class="mt-4 min-h-24 overflow-x-auto rounded-lg border bg-illustration p-4 text-xs">
      <pre v-if="graph" class="font-mono">{{ JSON.stringify(graph, null, 2) }}</pre>
      <p v-else class="text-muted-foreground">No graph yet.</p>
    </div>
  </section>
</template>
