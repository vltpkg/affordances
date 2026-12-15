<script lang="ts">
  import { untrack } from 'svelte'
  import { getAffordances, type Affordances } from '../src/index.ts'

  let { onReady }: { onReady?: (affordances: Affordances) => void } = $props()
  const affordances = getAffordances()
  untrack(() => onReady?.(affordances))
</script>

<p data-actions>{affordances.graph ? affordances.graph.actions.length : 'none'}</p>
