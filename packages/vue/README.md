# @affordances/vue

Affordances for Vue. `<AffordancesProvider>` loads the current page's graph and registers each available action as a WebMCP tool for browser agents; the tools call the page's Affordances endpoint, so they pass the same checks as any agent. A person's own controls call actions declared `ui: true` with `{ via: 'ui' }`. `<Affordance>` and `v-bind="affordance(name, input)"` mark the controls a person would use for an action, for agents that read the DOM. `<AffordancesDevtools>` from `@affordances/vue/dev` outlines them in development.

The components are render functions, so the package needs no SFC build. md's markers for Vue are in `@affordances/md/vue`.

```bash
vlt install @affordances/vue
```

```vue
<script setup lang="ts">
import { AffordancesProvider } from '@affordances/vue'

const route = useRoute()
</script>

<template>
  <AffordancesProvider :path="route.fullPath.split('#')[0]" @delta="() => refreshNuxtData()">
    <NuxtPage />
  </AffordancesProvider>
</template>
```

Docs: [https://github.com/vltpkg/affordances/blob/main/apps/docs/content/guides/react.mdx](https://github.com/vltpkg/affordances/blob/main/apps/docs/content/guides/react.mdx)
