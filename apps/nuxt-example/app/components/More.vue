<script setup lang="ts">
import { ChevronDownIcon } from '@lucide/vue'

defineProps<{ title: string; items: string[] }>()
</script>

<template>
  <details class="group border-b [&_summary::-webkit-details-marker]:hidden">
    <summary
      class="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
    >
      {{ title }}
      <ChevronDownIcon
        aria-hidden="true"
        class="size-4 text-muted-foreground transition-transform duration-200 ease-out group-open:rotate-180 motion-reduce:transition-none"
      />
    </summary>
    <ul class="space-y-1.5 pb-4 text-sm text-pretty text-muted-foreground">
      <li v-for="item in items" :key="item">{{ item }}</li>
    </ul>
  </details>
</template>
