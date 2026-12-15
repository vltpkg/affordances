<script lang="ts">
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()
</script>

<svelte:head>
  <title>Orders · Acme Store</title>
</svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Orders</h1>
{#if !data.orders.length}
  <p class="mt-2 text-muted-foreground">
    No orders yet.
    <a href="/" class="text-foreground underline underline-offset-4">Browse the index</a>
  </p>
{:else}
  <ol class="mt-8 border-t">
    {#each data.orders as order (order.id)}
      <li
        class="grid gap-x-6 gap-y-2 border-b py-5 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
      >
        <div class="flex justify-between gap-4 sm:block">
          <p class="font-mono">{order.id}</p>
          <time datetime={order.placedAt} class="text-muted-foreground">{order.placed}</time>
        </div>
        <ul class="text-muted-foreground">
          {#each order.items as item (`${item.name}-${item.variant}`)}
            <li>
              <span class="font-mono text-xs tabular-nums">{item.quantity} ×</span>
              <span class="text-foreground">{item.name}</span>{item.variant ? `, ${item.variant}` : ''}
            </li>
          {/each}
        </ul>
        <p class="font-mono tabular-nums sm:text-right">{order.total}</p>
      </li>
    {/each}
  </ol>
{/if}
