<script setup lang="ts">
// what every page shows, the error page included: the header's cart count, and the categories in the header and
// footer. the provider's onDelta (app.vue) refetches it after every call
const { data: shell } = await useFetch('/api/storefront/shell', { key: 'shell' })
</script>

<template>
  <SiteHeader :cart-count="shell?.cartCount ?? 0" :categories="shell?.categories ?? []" />
  <main class="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
    <!-- the page, or in Agent view the graph an agent gets at this url -->
    <AgentFrame><slot /></AgentFrame>
  </main>
  <SiteFooter :categories="shell?.categories ?? []" />
</template>
