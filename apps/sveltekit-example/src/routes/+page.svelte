<script lang="ts">
  import { cn } from 'cn'
  import ProductArt from '#lib/components/ProductArt.svelte'
  import ProductList from '#lib/components/ProductList.svelte'
  import Stars from '#lib/components/Stars.svelte'
  import { searchHref } from '#lib/search.ts'
  import { buttonVariants } from '#lib/ui.ts'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  const heading = 'text-lg font-semibold tracking-tight'
</script>

<svelte:head>
  <title>Acme Store</title>
</svelte:head>

<section class="grid items-center gap-8 md:grid-cols-2 md:gap-12">
  <div>
    <p class="text-sm text-muted-foreground">New: the Grid Poster, now in A2</p>
    <h1 class="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
      Studio goods, made in small runs
    </h1>
    <p class="mt-4 max-w-md text-pretty text-muted-foreground">
      Heavy cotton, thick keycaps, and paper that takes a fountain pen. Things for the desk, the
      wall, and the walk in between.
    </p>
    <div class="mt-6 flex flex-wrap gap-2">
      <a href="#products" class={cn(buttonVariants({ size: 'lg' }), 'h-9 px-4 text-sm')}>
        Shop all products
      </a>
      <a
        href="/products/grid-poster"
        class={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-9 px-4 text-sm')}
      >
        See the poster
      </a>
    </div>
  </div>
  <ProductArt slug="grid-poster" class="aspect-[4/3]" />
</section>

<section aria-labelledby="categories" class="mt-20">
  <h2 id="categories" class={heading}>Shop by category</h2>
  <ul class="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6">
    {#each data.categories as { name: category, blurb, slug } (category)}
      <li class="group relative">
        <ProductArt
          {slug}
          class="aspect-[4/3] transition-colors duration-150 ease-out group-hover:bg-accent"
        />
        <h3 class="mt-3 text-sm font-medium">
          <a
            href={searchHref(category)}
            class="outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/30"
          >
            {category}
          </a>
        </h3>
        <p class="mt-0.5 text-xs text-muted-foreground">{blurb}</p>
      </li>
    {/each}
  </ul>
</section>

<section id="products" aria-labelledby="products-heading" class="mt-20 scroll-mt-20">
  <h2 id="products-heading" class={heading}>All products</h2>
  <ProductList products={data.products} class="mt-6" />
</section>

<section aria-labelledby="customers" class="mt-20 border-t pt-12">
  <div class="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
    <h2 id="customers" class={heading}>What customers say</h2>
    <p class="flex items-center gap-2 text-sm text-muted-foreground">
      <Stars rating={data.reviews.average} />
      {data.reviews.average} from {data.reviews.count.toLocaleString('en-US')} reviews
    </p>
  </div>
  <ul class="mt-8 grid gap-8 sm:grid-cols-3">
    {#each data.testimonials as t (t.author)}
      <li>
        <figure>
          <blockquote class="text-pretty">“{t.quote}”</blockquote>
          <figcaption class="mt-3 text-sm text-muted-foreground">
            {t.author}, on the {t.detail}
          </figcaption>
        </figure>
      </li>
    {/each}
  </ul>
</section>
