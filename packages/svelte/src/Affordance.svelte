<script lang="ts">
  import { affordance } from '@affordances/client'
  import type { Snippet } from 'svelte'

  // marks the element(s) a person would use for an action, for DOM-reading agents and the dev overlay: the same
  // display: contents span as @affordances/react's. {...affordance(name, input)} puts the attributes on a control
  // instead. never an action or attachment: those run only once mounted, so server html would lack the attributes
  let {
    name,
    input,
    children,
  }: { name: string; input?: Record<string, unknown>; children?: Snippet } = $props()
</script>

<span {...affordance(name, input)} style="display:contents">{@render children?.()}</span>
