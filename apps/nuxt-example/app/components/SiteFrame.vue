<script setup lang="ts">
// what every page shows, the error page included: the header's cart count, and the categories in the header and
// footer. refreshNuxtData() after a cart change refetches it
const { data: shell } = await useFetch('/api/shell', { key: 'shell' })
</script>

<template>
  <!-- seam (P4-graph): the Affordances provider (the client in context, and its placeOrder confirm dialog) wraps everything here -->
  <SiteHeader :cart-count="shell?.cartCount ?? 0" :categories="shell?.categories ?? []" />
  <main class="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
    <!-- seam (P4-graph): the Agent view frame wraps the page, swapping it for its graph -->
    <slot />
  </main>
  <SiteFooter :categories="shell?.categories ?? []" />
  <!-- seam (P4-graph): the devtools overlay mounts here in development -->
</template>
