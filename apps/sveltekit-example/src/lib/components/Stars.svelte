<script lang="ts">
  import { StarIcon } from '@lucide/svelte'
  import { cn } from 'cn'

  let { rating, class: className }: { rating: number; class?: string } = $props()
</script>

<!-- the stars are drawn for the eye; a screen reader gets "4.7 out of 5 stars" -->
<span class={cn('inline-flex gap-px text-foreground', className)}>
  {#each [1, 2, 3, 4, 5] as n (n)}
    <StarIcon
      aria-hidden="true"
      class={cn('size-3.5', n <= Math.round(rating) ? 'fill-current' : 'opacity-25')}
    />
  {/each}
  <span class="sr-only">{rating} out of 5 stars</span>
</span>
