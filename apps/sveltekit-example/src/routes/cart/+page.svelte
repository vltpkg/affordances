<script lang="ts">
  import { MinusIcon, PlusIcon } from '@lucide/svelte'
  import { enhance } from '$app/forms'
  import { affordance, getAffordances } from '@affordances/svelte'
  import { cn } from 'cn'
  import ProductArt from '#lib/components/ProductArt.svelte'
  import ProductList from '#lib/components/ProductList.svelte'
  import SubmitButton from '#lib/components/SubmitButton.svelte'
  import Totals from '#lib/components/Totals.svelte'
  import { submitting } from '#lib/submitting.svelte.ts'
  import { buttonVariants } from '#lib/ui.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  // one for all the cart's forms: while one change runs, the others wait for its fresh state
  // the form actions change the store, so the page's graph (and its tools) refetches after each
  const change = submitting(getAffordances().refresh)
</script>

<svelte:head>
  <title>Cart · Acme Store</title>
</svelte:head>

<div class="flex items-baseline justify-between gap-4">
  <h1 class="text-2xl font-semibold tracking-tight">Cart</h1>
  <a
    href="/"
    class="rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
  >
    Continue shopping
  </a>
</div>
{#if form?.error}
  <p role="alert" class="mt-4 text-sm text-destructive">{form.error}</p>
{/if}
{#if !data.cart.count}
  <p class="mt-2 text-muted-foreground">
    Your cart is empty.
    <a href="/" class="text-foreground underline underline-offset-4">Browse the index</a>
  </p>
{:else}
  <div class="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
    <ul class="border-t">
      {#each data.cart.items as item (item.sku)}
        <li class="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-4 border-b py-4">
          <ProductArt slug={item.href.split('/').at(-1)!} />
          <div class="min-w-0">
            <a href={item.href} class="font-medium underline-offset-4 hover:underline">
              {item.name}
            </a>
            <p class="text-sm text-muted-foreground">
              {item.variant ? `${item.variant}, ` : ''}<span class="font-mono text-xs"
                >{item.sku}</span
              >
            </p>
            <div class="mt-3 flex items-center gap-2">
              <!-- the pressed button's name and value come with the form data -->
              <form
                method="POST"
                action="?/updateQuantity"
                use:enhance={change.enhance}
                {...affordance('updateQuantity', { sku: item.sku })}
                class="flex h-7 items-center rounded-md border"
              >
                <input type="hidden" name="sku" value={item.sku} />
                <SubmitButton
                  pending={change.pending}
                  name="quantity"
                  value={item.quantity - 1}
                  variant="ghost"
                  size="icon"
                  disabled={item.quantity <= 1}
                  aria-label={`One fewer ${item.name}`}
                >
                  <MinusIcon />
                </SubmitButton>
                <output class="w-6 text-center font-mono text-xs tabular-nums">
                  {item.quantity}
                </output>
                <SubmitButton
                  pending={change.pending}
                  name="quantity"
                  value={item.quantity + 1}
                  variant="ghost"
                  size="icon"
                  disabled={item.quantity >= Math.min(item.stock, 10)}
                  aria-label={`One more ${item.name}`}
                >
                  <PlusIcon />
                </SubmitButton>
              </form>
              <form
                method="POST"
                action="?/removeItem"
                use:enhance={change.enhance}
                {...affordance('removeItem', { sku: item.sku })}
              >
                <input type="hidden" name="sku" value={item.sku} />
                <SubmitButton pending={change.pending} variant="ghost" class="text-muted-foreground">
                  Remove
                </SubmitButton>
              </form>
            </div>
          </div>
          <p class="font-mono text-sm tabular-nums">{item.total}</p>
        </li>
      {/each}
    </ul>
    <aside aria-labelledby="summary" class="self-start md:sticky md:top-24">
      <h2 id="summary" class="text-sm font-medium">Order summary</h2>
      <div class="mt-2">
        <Totals count={data.cart.count} total={data.cart.subtotal} />
      </div>
      <a href="/checkout" class={cn(buttonVariants({ size: 'lg' }), 'mt-6 h-9 w-full text-sm')}>
        Check out
      </a>
      <ul class="mt-6 space-y-1.5 text-xs text-muted-foreground">
        <li>Free shipping on every order</li>
        <li>Free returns within 30 days</li>
        <li>Taxes included where they apply</li>
      </ul>
    </aside>
    {#if data.upsell.length > 0}
      <section aria-labelledby="upsell" class="mt-10 border-t pt-10 md:col-span-2">
        <h2 id="upsell" class="text-lg font-semibold tracking-tight">Pairs well with</h2>
        <ProductList products={data.upsell} class="mt-6" />
      </section>
    {/if}
  </div>
{/if}
