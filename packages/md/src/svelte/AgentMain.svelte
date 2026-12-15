<script lang="ts">
  import type { Snippet } from 'svelte'

  // when present, only these subtrees (in document order) become the markdown
  let { children }: { children?: Snippet } = $props()
</script>

<affordances-md data-mode="main" style="display:contents">{@render children?.()}</affordances-md>
