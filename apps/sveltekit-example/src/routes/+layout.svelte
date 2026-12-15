<script lang="ts">
  import './layout.css'
  import { building, dev } from '$app/env'
  import { goto, refreshAll } from '$app/navigation'
  import { page } from '$app/state'
  import { AffordancesProvider } from '@affordances/svelte'
  import { AffordancesDevtools } from '@affordances/svelte/dev'
  import AgentFrame from '#lib/components/AgentFrame.svelte'
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte'
  import SiteFooter from '#lib/components/SiteFooter.svelte'
  import SiteHeader from '#lib/components/SiteHeader.svelte'
  import type { LayoutProps } from './$types'

  let { data, children }: LayoutProps = $props()
  let dialog: ConfirmDialog
  // the page's path and query; a prerendered page has no query, and kit refuses url.search while it's built
  const path = $derived(building ? page.url.pathname : page.url.pathname + page.url.search)

  // after an agent's call (a WebMCP tool) or a person's UI-mode call: the loads read the store, so rerunning them
  // shows the change, the header's count included; then a redirect, through kit when it's one of the app's routes
  const follow = async (href: string) => {
    try {
      await goto(href)
    } catch {
      const target = new URL(href, location.href)
      if (target.origin === location.origin) location.assign(target)
    }
  }
</script>

<svelte:head>
  <meta name="description" content="Studio goods in small runs. A demo store that agents can operate." />
</svelte:head>

<!-- the page's graph and its actions as WebMCP tools, following the url; an agent's confirm action asks in the dialog -->
<AffordancesProvider
  {path}
  onDelta={async (delta) => {
    await refreshAll()
    if (delta.redirect) await follow(delta.redirect)
  }}
  confirm={(message) => dialog.ask(message)}
>
  <SiteHeader cartCount={data.cartCount} categories={data.categories} />
  <main class="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
    <!-- the page, or in Agent view the graph an agent gets at this url -->
    <AgentFrame>{@render children()}</AgentFrame>
  </main>
  <SiteFooter categories={data.categories} />
  {#if dev}<AffordancesDevtools />{/if}
</AffordancesProvider>
<ConfirmDialog bind:this={dialog} />
