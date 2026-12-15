<script lang="ts">
  import { enhance } from '$app/forms'
  import { affordance, getAffordances } from '@affordances/svelte'
  import SubmitButton from '#lib/components/SubmitButton.svelte'
  import Totals from '#lib/components/Totals.svelte'
  import { submitting } from '#lib/submitting.svelte.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  const reassurance = [
    ['Delivery', 'Free standard shipping. Dispatched within 2 business days, arriving in 3–5.'],
    ['Returns', 'Free within 30 days of delivery for unused items.'],
    ['Payment', 'Encrypted and processed securely. We never store card details.'],
    ['Questions', 'hello@affordsupply.example, answered within a day.'],
  ]

  const short = $derived(data.cart.items.find((i) => i.quantity > i.stock))
  // kit follows the action's redirect to the orders, and reruns the layout's load for the header's count
  // the form actions change the store, so the page's graph (and its tools) refetches after each
  const place = submitting(getAffordances().refresh)
</script>

<svelte:head>
  <title>Checkout · Acme Store</title>
</svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Checkout</h1>
{#if !data.cart.count}
  <p class="mt-2 text-muted-foreground">
    Nothing to check out yet.
    <a href="/" class="text-foreground underline underline-offset-4">Browse the index</a>
  </p>
{:else}
  <div class="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
    <div>
      <h2 id="order-summary" class="text-sm font-medium">Order summary</h2>
      <ul aria-labelledby="order-summary" class="mt-3 border-t text-sm">
        {#each data.cart.items as item (item.sku)}
          <li class="flex items-baseline justify-between gap-4 border-b py-3">
            <div class="min-w-0">
              <p class="font-medium">{item.name}</p>
              <p class="text-muted-foreground">
                {item.variant ? `${item.variant}, ` : ''}<span class="font-mono text-xs tabular-nums"
                  >{item.quantity} × {item.price}</span
                >
              </p>
            </div>
            <p class="font-mono tabular-nums">{item.total}</p>
          </li>
        {/each}
      </ul>
      <div class="mt-4">
        <Totals count={data.cart.count} total={data.cart.subtotal} />
      </div>
      <!-- a person's own submit: kit's form action runs placeOrder with no dialog, and its redirect is a 303 to the
           orders. an agent's placeOrder asks the person first, in the layout's dialog -->
      <form
        method="POST"
        action="?/placeOrder"
        use:enhance={place.enhance}
        {...affordance('placeOrder')}
        class="mt-8"
      >
        <SubmitButton
          pending={place.pending}
          size="lg"
          class="h-9 w-full text-sm"
          disabled={!!short}
        >
          Place order
        </SubmitButton>
      </form>
      <p class="mt-3 text-sm text-muted-foreground" role={form?.error ? 'alert' : undefined}>
        {#if form?.error}
          {form.error}
        {:else if short}
          Only {short.stock} left of {short.name}. Change the quantity in your cart.
        {:else}
          This is a demo store. Placing an order reserves the stock, and nothing ships.
        {/if}
      </p>
      <a
        href="/cart"
        class="mt-6 inline-block rounded-sm text-sm text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        Return to cart
      </a>
    </div>
    <aside aria-label="Delivery and returns" class="self-start text-sm">
      <dl class="space-y-4">
        {#each reassurance as [term, detail] (term)}
          <div>
            <dt class="font-medium">{term}</dt>
            <dd class="mt-0.5 text-pretty text-muted-foreground">{detail}</dd>
          </div>
        {/each}
      </dl>
    </aside>
  </div>
{/if}
