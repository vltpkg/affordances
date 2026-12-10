<script lang="ts">
  import { cn } from 'cn'
  import ProductArt from './ProductArt.svelte'

  // the drawing stands in for photography: a full view, then closer crops around its detail
  let {
    slug,
    name,
    focus,
    class: className,
  }: { slug: string; name: string; focus: [number, number]; class?: string } = $props()

  const crop = (size: number) => `${focus[0] - size / 2} ${focus[1] - size / 2} ${size} ${size}`
  const views = $derived([
    { label: 'front', viewBox: '0 0 96 96' },
    { label: 'detail', viewBox: crop(48) },
    { label: 'close-up', viewBox: crop(28) },
  ])
  let shown = $state(0)
</script>

<div class={className}>
  <ProductArt
    {slug}
    alt={`${name}, ${views[shown]!.label}`}
    viewBox={views[shown]!.viewBox}
    class="max-md:aspect-[4/3]"
  />
  <ul class="mt-3 grid grid-cols-5 gap-2">
    {#each views as view, i (view.label)}
      <li>
        <button
          type="button"
          onclick={() => (shown = i)}
          aria-current={i === shown || undefined}
          aria-label={`Show ${view.label} view`}
          class={cn(
            'block w-full rounded-md outline-none ring-offset-2 ring-offset-background transition-shadow duration-150 ease-out',
            'hover:ring-1 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring/50 aria-current:ring-1 aria-current:ring-foreground',
          )}
        >
          <ProductArt {slug} viewBox={view.viewBox} />
        </button>
      </li>
    {/each}
  </ul>
</div>
