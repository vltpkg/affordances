<script lang="ts">
  import { agentView } from '#lib/agent-view.svelte.ts'

  // a demo control, not part of the store: the bench hides it from the browser agent (data-demo-only)
</script>

<button
  type="button"
  data-demo-only
  aria-pressed={agentView.on}
  onclick={() => (agentView.on = !agentView.on)}
  class="h-7 rounded-md px-2 font-pixel text-[13.16px] font-normal text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
>
  Agent view
</button>
