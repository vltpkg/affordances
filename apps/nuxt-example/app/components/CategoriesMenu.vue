<script setup lang="ts">
import { ChevronDownIcon } from '@lucide/vue'
import type { Category } from '~~/server/lib/content'
import { searchHref } from '~/utils/search'

// a dropdown per category, like a small shop's mega menu: its products, then the whole category.
// apps/example uses the ui kit's navigation menu (base ui, react); this is a disclosure per category:
// a click or a hover opens it, and escape, a click elsewhere, leaving it or a navigation close it
defineProps<{ categories: Category[] }>()

const open = ref<string | null>(null)
const nav = useTemplateRef<HTMLElement>('nav')
const triggers: Record<string, HTMLButtonElement> = {}

const route = useRoute()
watch(
  () => route.fullPath,
  () => (open.value = null),
)

const onPointerDown = (event: PointerEvent) => {
  if (open.value && !nav.value?.contains(event.target as Node)) open.value = null
}
const onKeyDown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || !open.value) return
  // focus goes back to the trigger only from inside the menu, not when a hover opened it
  if (nav.value?.contains(document.activeElement)) triggers[open.value]?.focus()
  open.value = null
}
onMounted(() => {
  window.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('keydown', onKeyDown)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('keydown', onKeyDown)
})

const onFocusOut = (category: string, event: FocusEvent) => {
  const item = event.currentTarget as HTMLElement
  if (open.value === category && !item.contains(event.relatedTarget as Node)) open.value = null
}

const link =
  'flex items-center gap-3 rounded-sm p-2 text-sm transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1'
</script>

<template>
  <nav ref="nav" aria-label="Main" class="max-md:hidden">
    <ul class="flex items-center">
      <li
        v-for="({ name: category, blurb, products }, i) in categories"
        :key="category"
        class="relative"
        @pointerenter="(e: PointerEvent) => e.pointerType === 'mouse' && (open = category)"
        @pointerleave="
          (e: PointerEvent) => e.pointerType === 'mouse' && open === category && (open = null)
        "
        @focusout="onFocusOut(category, $event)"
      >
        <button
          :ref="(el) => el && (triggers[category] = el as HTMLButtonElement)"
          type="button"
          :aria-expanded="open === category"
          :aria-controls="`categories-menu-${i}`"
          class="group inline-flex h-8 w-max items-center justify-center rounded-sm px-3 text-sm text-muted-foreground transition-[color,box-shadow] outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 aria-expanded:text-foreground"
          @click="open = open === category ? null : category"
        >
          {{ category }}
          <ChevronDownIcon
            aria-hidden="true"
            class="relative top-px ml-1 size-3 transition duration-300 group-aria-expanded:rotate-180"
          />
        </button>
        <!-- the padding bridges the gap to the trigger, so the pointer can cross it without closing -->
        <div
          :id="`categories-menu-${i}`"
          :hidden="open !== category"
          class="absolute top-full left-0 z-50 pt-1.5"
        >
          <div
            class="w-72 rounded-sm border bg-popover p-1 text-popover-foreground shadow motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95"
          >
            <p class="px-2 pt-1 pb-2 text-xs text-muted-foreground">{{ blurb }}</p>
            <ul>
              <li v-for="product in products" :key="product.slug">
                <NuxtLink :to="`/products/${product.slug}`" :class="link">
                  <ProductArt :slug="product.slug" class="size-10 shrink-0" />
                  {{ product.name }}
                </NuxtLink>
              </li>
              <li class="mt-1 border-t pt-1">
                <NuxtLink :to="searchHref(category)" :class="link">
                  Shop all {{ category.toLowerCase() }}
                </NuxtLink>
              </li>
            </ul>
          </div>
        </div>
      </li>
    </ul>
  </nav>
</template>
