<script lang="ts">
  import type { Snippet } from 'svelte'

  // in the markdown, hidden from people. it must say what the page already shows people: not for cloaking.
  // hidden, not display: contents, which would override it and show it
  let { children }: { children?: Snippet } = $props()
</script>

<affordances-md data-mode="only" hidden>{@render children?.()}</affordances-md>
