<script setup lang="ts">
// a demo control, not part of the store: the bench hides it from the browser agent (data-demo-only)
const { on, set } = useAgentView()
</script>

<template>
  <button
    type="button"
    data-demo-only
    :aria-pressed="on"
    class="h-7 rounded-md px-2 font-pixel text-[13.16px] font-normal text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
    @click="set(!on)"
  >
    Agent view
  </button>
</template>
