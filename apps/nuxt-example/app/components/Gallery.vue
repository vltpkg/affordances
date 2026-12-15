<script setup lang="ts">
import { cn } from 'cn'

// the drawing stands in for photography: a full view, then closer crops around its detail
const props = defineProps<{ slug: string; name: string; focus: [number, number]; class?: string }>()

const crop = (size: number) =>
  `${props.focus[0] - size / 2} ${props.focus[1] - size / 2} ${size} ${size}`
const views = computed(() => [
  { label: 'front', viewBox: '0 0 96 96' },
  { label: 'detail', viewBox: crop(48) },
  { label: 'close-up', viewBox: crop(28) },
])
const shown = ref(0)
</script>

<template>
  <div :class="props.class">
    <ProductArt
      :slug="slug"
      :alt="`${name}, ${views[shown]!.label}`"
      :view-box="views[shown]!.viewBox"
      class="max-md:aspect-[4/3]"
    />
    <ul class="mt-3 grid grid-cols-5 gap-2">
      <li v-for="(view, i) in views" :key="view.label">
        <button
          type="button"
          :aria-current="i === shown || undefined"
          :aria-label="`Show ${view.label} view`"
          :class="
            cn(
              'block w-full rounded-md outline-none ring-offset-2 ring-offset-background transition-shadow duration-150 ease-out',
              'hover:ring-1 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring/50 aria-current:ring-1 aria-current:ring-foreground',
            )
          "
          @click="shown = i"
        >
          <ProductArt :slug="slug" :view-box="view.viewBox" />
        </button>
      </li>
    </ul>
  </div>
</template>
