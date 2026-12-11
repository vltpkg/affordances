<script lang="ts">
  import type { Snippet } from 'svelte'

  // people see children; the markdown gets what markdown.ts's `slots` export returns for `name` (its own block), or
  // the children when nothing fills it. one name per page: a name rendered twice is filled nowhere
  let { name, children }: { name: string; children?: Snippet } = $props()
</script>

<affordances-md data-mode="slot" style="display:contents" data-name={name}>{@render children?.()}</affordances-md>
