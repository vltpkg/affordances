# @affordances/svelte

Affordances for Svelte 5. `<AffordancesProvider>` loads the current page's graph and registers each available action as a WebMCP tool for browser agents; the tools call the page's Affordances endpoint, so they pass the same checks as any agent. A person's own controls call actions declared `ui: true` with `{ via: 'ui' }`. `<Affordance>` and `{...affordance(name, input)}` mark the controls a person would use for an action, for agents that read the DOM. `<AffordancesDevtools>` from `@affordances/svelte/dev` outlines them in development.

The package ships `.svelte` files, compiled by your app's Svelte plugin. md's markers for Svelte are in `@affordances/md/svelte`.

```bash
vlt install @affordances/svelte
```

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation'
  import { page } from '$app/state'
  import { AffordancesProvider } from '@affordances/svelte'

  let { children } = $props()
</script>

<AffordancesProvider
  path={page.url.pathname + page.url.search}
  onDelta={(delta) => (delta.redirect ? goto(delta.redirect) : invalidateAll())}
>
  {@render children()}
</AffordancesProvider>
```

In a component under it, `getAffordances()` returns `graph` and `lastDelta` (reactive getters), `call` and `refresh`. Like Svelte's `getContext`, call it while the component initialises.

Docs: [https://github.com/vltpkg/affordances/blob/main/apps/docs/content/guides/react.mdx](https://github.com/vltpkg/affordances/blob/main/apps/docs/content/guides/react.mdx)
