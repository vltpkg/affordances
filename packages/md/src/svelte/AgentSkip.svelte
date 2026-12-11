<script lang="ts">
  import type { Snippet } from 'svelte'

  // left out of the markdown: promos, chrome inside main, third-party widgets
  let { children }: { children?: Snippet } = $props()
</script>

<affordances-md data-mode="skip" style="display:contents">{@render children?.()}</affordances-md>
