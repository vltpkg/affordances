<script lang="ts">
  import { ChevronRightIcon } from '@lucide/svelte'
  import { AgentText } from '@affordances/md/svelte'
  import { affordance, getAffordances } from '@affordances/svelte'
  import { enhance } from '$app/forms'
  import { cn } from 'cn'
  import Gallery from '#lib/components/Gallery.svelte'
  import More from '#lib/components/More.svelte'
  import ProductList from '#lib/components/ProductList.svelte'
  import Stars from '#lib/components/Stars.svelte'
  import SubmitButton from '#lib/components/SubmitButton.svelte'
  import { searchHref } from '#lib/search.ts'
  import { submitting } from '#lib/submitting.svelte.ts'
  import { input } from '#lib/ui.ts'
  import { remaining } from '#lib/variant.ts'
  import type { PageProps } from './$types'

  let { data, form, params }: PageProps = $props()

  const product = $derived(data.product)
  const available = $derived(product.variants.filter((v) => remaining(v) > 0))
  // kit resets the form after adding, so keep the variant that was just added selected
  const open = $derived(available.find((v) => v.inCart) ?? available[0])
  const inCart = $derived(product.variants.reduce((sum, v) => sum + (v.inCart ?? 0), 0))
  const pricesDiffer = $derived(new Set(product.variants.map((v) => v.price)).size > 1)

  // one honest sentence about what's scarce
  const availability = $derived.by(() => {
    const notes = product.variants.flatMap((v) => {
      const left = remaining(v)
      const what = product.option ? `${product.option} ${v.label}` : product.name
      if (v.stock === 0) return `${what} is sold out.`
      if (left === 0) return `Every ${what} in stock is in your cart.`
      if (left <= 3) return product.option ? `${left} left in ${v.label}.` : `${left} left.`
      return []
    })
    return notes.length ? notes.join(' ') : 'In stock.'
  })

  // the form action changes the store, so the page's graph (and its tools) refetches after it
  const add = submitting(getAffordances().refresh)
  const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
  const heading = 'text-lg font-semibold tracking-tight'
</script>

<svelte:head>
  <title>{product.name} · Acme Store</title>
  <meta name="description" content={product.description} />
</svelte:head>

<!-- a new product is a new page, so its gallery and form start fresh, as each slug does under next -->
{#key params.slug}
  <nav aria-label="breadcrumb">
    <ol
      class="flex flex-wrap items-center gap-1.5 text-sm wrap-break-word text-muted-foreground"
    >
      <li class="inline-flex items-center gap-1">
        <a href="/" class="transition-colors hover:text-foreground">Home</a>
      </li>
      <li role="presentation" aria-hidden="true" class="[&>svg]:size-3.5"><ChevronRightIcon /></li>
      <li class="inline-flex items-center gap-1">
        <a href={searchHref(product.category)} class="transition-colors hover:text-foreground">
          {product.category}
        </a>
      </li>
      <li role="presentation" aria-hidden="true" class="[&>svg]:size-3.5"><ChevronRightIcon /></li>
      <li class="inline-flex items-center gap-1">
        <span aria-current="page" class="font-normal text-foreground">{product.name}</span>
      </li>
    </ol>
  </nav>
  <div class="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
    <Gallery
      slug={params.slug}
      name={product.name}
      focus={data.focus}
      class="self-start md:sticky md:top-24"
    />
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-balance">{product.name}</h1>
      <p class="mt-2 flex items-center gap-3">
        <span class="font-mono tabular-nums">{data.price}</span>
        <a
          href="#reviews"
          class="flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <Stars rating={data.reviews.average} />
          {data.reviews.count} reviews
        </a>
      </p>
      <p class="mt-6 max-w-prose text-pretty text-muted-foreground">{product.description}</p>

      <!-- a native form: kit's form action runs addToCart (formAction), with or without JS -->
      <form
        method="POST"
        action="?/addToCart"
        use:enhance={add.enhance}
        {...affordance('addToCart', product.variants.length === 1 ? { sku: product.variants[0]!.sku } : undefined)}
        class="mt-8"
      >
        {#if product.option}
          <fieldset>
            <legend class="text-sm font-medium">{product.option}</legend>
            <div class="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
              {#each product.variants as v (v.sku)}
                <label
                  class={cn(
                    'flex h-11 cursor-pointer flex-col items-center justify-center rounded-md border text-sm transition-colors duration-150 ease-out',
                    'hover:border-ring has-checked:border-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring/30',
                    'has-disabled:cursor-not-allowed has-disabled:border-border has-disabled:text-muted-foreground has-disabled:line-through',
                  )}
                >
                  <input
                    type="radio"
                    name="sku"
                    value={v.sku}
                    defaultChecked={v.sku === open?.sku}
                    disabled={remaining(v) <= 0}
                    class="sr-only"
                  />
                  {v.label}
                  {#if pricesDiffer}
                    <span class="font-mono text-xs text-muted-foreground tabular-nums">{v.price}</span>
                  {/if}
                </label>
              {/each}
            </div>
          </fieldset>
        {:else if open}
          <input type="hidden" name="sku" value={open.sku} />
        {/if}
        <p class="mt-3 text-sm text-muted-foreground">{availability}</p>
        <div class="mt-6 flex items-center gap-3">
          <label for="quantity" class="text-sm font-medium">Quantity</label>
          <input
            id="quantity"
            name="quantity"
            type="number"
            inputmode="numeric"
            min="1"
            max="10"
            defaultValue={1}
            disabled={!open}
            class={cn(input, 'h-9 w-16 text-center font-mono text-sm tabular-nums md:text-sm')}
          />
          <SubmitButton
            pending={add.pending}
            size="lg"
            class="h-9 flex-1 text-sm"
            disabled={!open}
          >
            {open ? 'Add to cart' : 'Sold out'}
          </SubmitButton>
        </div>
        {#if form?.error}
          <p role="alert" class="mt-3 text-sm text-destructive">{form.error}</p>
        {:else if inCart > 0}
          <p
            class="mt-3 text-sm text-muted-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
          >
            {inCart} in your cart.
            <a href="/cart" class="text-foreground underline underline-offset-4">View cart</a>
          </p>
        {/if}
      </form>

      <ul class="mt-6 space-y-1 text-sm text-muted-foreground">
        <li>Free shipping, dispatched within 2 business days</li>
        <li>Free returns within 30 days</li>
      </ul>
      <dl class="mt-10 border-t text-sm">
        {#each Object.entries(product.details) as [term, detail] (term)}
          <div class="grid grid-cols-[7rem_1fr] gap-4 border-b py-2.5">
            <dt class="text-muted-foreground">{term}</dt>
            <dd>{detail}</dd>
          </div>
        {/each}
        <div class="grid grid-cols-[7rem_1fr] gap-4 border-b py-2.5">
          <dt class="text-muted-foreground">SKU</dt>
          <!-- the gap separates them on screen; agents get a list -->
          <dd class="flex flex-wrap gap-x-3 font-mono text-xs leading-5">
            <AgentText md={product.variants.map((v) => v.sku).join(', ')}>
              {#each product.variants as v (v.sku)}
                <span>{v.sku}</span>
              {/each}
            </AgentText>
          </dd>
        </div>
      </dl>
      <More title="Shipping & returns" items={data.shipping} />
      <More title="Care" items={data.care} />
    </div>
  </div>

  <section id="reviews" aria-labelledby="reviews-heading" class="mt-20 scroll-mt-20 border-t pt-12">
    <h2 id="reviews-heading" class={heading}>Reviews</h2>
    <div class="mt-6 grid gap-10 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-12">
      <div>
        <p class="flex items-center gap-3">
          <span class="text-3xl font-semibold tracking-tight tabular-nums">
            {data.reviews.average}
          </span>
          <Stars rating={data.reviews.average} />
        </p>
        <p class="mt-1 text-sm text-muted-foreground">Based on {data.reviews.count} reviews</p>
        <ul class="mt-5 space-y-1.5 text-xs text-muted-foreground">
          {#each data.reviews.counts as n, i (i)}
            <li class="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2">
              <span>{5 - i} {i === 4 ? 'star' : 'stars'}</span>
              <span aria-hidden="true" class="h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  class="block h-full rounded-full bg-foreground"
                  style:width={`${(n / data.reviews.count) * 100}%`}
                ></span>
              </span>
              <span class="text-right font-mono tabular-nums">{n}</span>
            </li>
          {/each}
        </ul>
      </div>
      <ul class="divide-y border-y">
        {#each data.reviews.recent as review (review.author)}
          <li>
            <article class="py-5">
              <Stars rating={review.rating} />
              <h3 class="mt-2 font-medium">{review.title}</h3>
              <p class="mt-1 max-w-prose text-pretty text-muted-foreground">{review.body}</p>
              <p class="mt-3 text-xs text-muted-foreground">
                {review.author}, {review.location} · Verified buyer ·
                <time datetime={review.date}>{date.format(new Date(review.date))}</time>{review.bought
                  ? ` · ${review.bought}`
                  : ''}
              </p>
            </article>
          </li>
        {/each}
      </ul>
    </div>
  </section>

  <section aria-labelledby="related" class="mt-20 border-t pt-12">
    <h2 id="related" class={heading}>You may also like</h2>
    <ProductList products={data.related} class="mt-6" />
  </section>
{/key}
