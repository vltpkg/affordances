<script lang="ts">
  import { ChevronDownIcon } from '@lucide/svelte'
  import { afterNavigate } from '$app/navigation'
  import type { Category } from '#lib/server/content.ts'
  import { searchHref } from '#lib/search.ts'
  import ProductArt from './ProductArt.svelte'

  // a dropdown per category, like a small shop's mega menu: its products, then the whole category.
  // apps/example uses the ui kit's navigation menu (base ui, react); this is a disclosure per category:
  // a click or a hover opens it, and escape, a click elsewhere, leaving it or a navigation close it
  let { categories }: { categories: Category[] } = $props()

  let open = $state<string | null>(null)
  let nav = $state<HTMLElement>()
  const triggers: Record<string, HTMLButtonElement> = {}

  afterNavigate(() => (open = null))

  const link =
    'flex items-center gap-3 rounded-sm p-2 text-sm transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1'
</script>

<svelte:window
  onpointerdown={(event) => {
    if (open && !nav?.contains(event.target as Node)) open = null
  }}
  onkeydown={(event) => {
    if (event.key !== 'Escape' || !open) return
    // focus goes back to the trigger only from inside the menu, not when a hover opened it
    if (nav?.contains(document.activeElement)) triggers[open]?.focus()
    open = null
  }}
/>

<nav bind:this={nav} aria-label="Main" class="max-md:hidden">
  <ul class="flex items-center">
    {#each categories as { name: category, blurb, products }, i (category)}
      <li
        class="relative"
        onpointerenter={(event) => event.pointerType === 'mouse' && (open = category)}
        onpointerleave={(event) => event.pointerType === 'mouse' && open === category && (open = null)}
        onfocusout={(event) => {
          if (open === category && !event.currentTarget.contains(event.relatedTarget as Node))
            open = null
        }}
      >
        <button
          bind:this={triggers[category]}
          type="button"
          aria-expanded={open === category}
          aria-controls={`categories-menu-${i}`}
          onclick={() => (open = open === category ? null : category)}
          class="group inline-flex h-8 w-max items-center justify-center rounded-sm px-3 text-sm text-muted-foreground transition-[color,box-shadow] outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 aria-expanded:text-foreground"
        >
          {category}
          <ChevronDownIcon
            aria-hidden="true"
            class="relative top-px ml-1 size-3 transition duration-300 group-aria-expanded:rotate-180"
          />
        </button>
        <!-- the padding bridges the gap to the trigger, so the pointer can cross it without closing -->
        <div
          id={`categories-menu-${i}`}
          hidden={open !== category}
          class="absolute top-full left-0 z-50 pt-1.5"
        >
          <div
            class="w-72 rounded-sm border bg-popover p-1 text-popover-foreground shadow motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95"
          >
            <p class="px-2 pt-1 pb-2 text-xs text-muted-foreground">{blurb}</p>
            <ul>
              {#each products as product (product.slug)}
                <li>
                  <a href={`/products/${product.slug}`} class={link}>
                    <ProductArt slug={product.slug} class="size-10 shrink-0" />
                    {product.name}
                  </a>
                </li>
              {/each}
              <li class="mt-1 border-t pt-1">
                <a href={searchHref(category)} class={link}>
                  Shop all {category.toLowerCase()}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </li>
    {/each}
  </ul>
</nav>
