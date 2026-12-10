<script lang="ts">
  import ProductList from '#lib/components/ProductList.svelte'
  import SearchForm from '#lib/components/SearchForm.svelte'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  const count = $derived(data.search.results.length)
</script>

<svelte:head>
  <title>Search · Acme Store</title>
</svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Search</h1>
{#key data.search.query}
  <SearchForm value={data.search.query} class="mt-6 sm:w-80" />
{/key}
{#if data.search.query}
  <p class="mt-8 text-sm text-muted-foreground" aria-live="polite">
    {count ? `${count} ${count === 1 ? 'result' : 'results'}` : 'No results'} for “{data.search.query}”
  </p>
{/if}
{#if count > 0}
  <ProductList products={data.search.results} class="mt-4" />
{/if}
