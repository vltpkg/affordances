<script lang="ts">
  import { mountDevtools } from '@affordances/client/dev'
  import { getClient } from './context.js'

  // dev only: ⌥A outlines every affordance on the page with its action name and availability, and shows the last delta
  let { shortcut = 'KeyA' }: { shortcut?: string } = $props()

  const affordances = getClient()
  // the overlay is fixed, so this only holds it in the tree; it mounts in the browser, and again for a new shortcut
  let host: HTMLSpanElement
  $effect(() => mountDevtools(affordances, { shortcut, container: host }))
</script>

<span bind:this={host} style="display:contents"></span>
