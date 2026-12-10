<script setup lang="ts">
import { StarIcon } from '@lucide/vue'
import { cn } from 'cn'

const props = defineProps<{ rating: number; class?: string }>()
</script>

<!-- the stars are drawn for the eye; a screen reader gets "4.7 out of 5 stars" -->
<template>
  <span :class="cn('inline-flex gap-px text-foreground', props.class)">
    <StarIcon
      v-for="n in 5"
      :key="n"
      aria-hidden="true"
      :class="cn('size-3.5', n <= Math.round(rating) ? 'fill-current' : 'opacity-25')"
    />
    <span class="sr-only">{{ rating }} out of 5 stars</span>
  </span>
</template>
