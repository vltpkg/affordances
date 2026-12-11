<script lang="ts">
  import type { Snippet } from 'svelte'

  // people see children; the markdown gets `md`, verbatim (inline, or as its own block with `block`)
  let { md, block, children }: { md: string; block?: boolean; children?: Snippet } = $props()
</script>

<affordances-md data-mode="text" style="display:contents" data-md={md} data-block={block ? '' : undefined}>{@render children?.()}</affordances-md>
