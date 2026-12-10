<script lang="ts">
  import './layout.css'
  import SiteFooter from '#lib/components/SiteFooter.svelte'
  import SiteHeader from '#lib/components/SiteHeader.svelte'
  import type { LayoutProps } from './$types'

  // seam (P3-md): apps/example also serves /llms.txt and /llms-full.txt, and md for each page; none of it is built here
  // seam (P3-graph): apps/example's /api/affordances/graph and md routes, and the graph read on each page's url, go here

  let { data, children }: LayoutProps = $props()
</script>

<svelte:head>
  <meta name="description" content="Studio goods in small runs. A demo store that agents can operate." />
</svelte:head>

<!-- seam (P3-graph): the Affordances provider (the client in context, and its placeOrder confirm dialog) wraps everything here -->
<SiteHeader cartCount={data.cartCount} categories={data.categories} />
<main class="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
  <!-- seam (P3-graph): the Agent view frame wraps the page, swapping it for its graph -->
  {@render children()}
</main>
<SiteFooter categories={data.categories} />
<!-- seam (P3-graph): the devtools overlay mounts here in development -->
