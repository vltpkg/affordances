<script setup lang="ts">
const route = useRoute()
// ?q= is free text; a repeated ?q= takes the first
const q = computed(() => {
  const value = route.query.q
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' ? first.trim() : ''
})
const { data } = await useFetch('/api/storefront/search', {
  query: { q },
  key: 'storefront:search',
})
useHead({ title: 'Search · Acme Store' })

const count = computed(() => data.value?.results.length ?? 0)
</script>

<template>
  <h1 class="text-2xl font-semibold tracking-tight">Search</h1>
  <SearchForm :key="q" :value="q" class="mt-6 sm:w-80" />
  <p v-if="q && data" class="mt-8 text-sm text-muted-foreground" aria-live="polite">
    {{ count ? `${count} ${count === 1 ? 'result' : 'results'}` : 'No results' }} for “{{ q }}”
  </p>
  <ProductList v-if="data && count > 0" :products="data.results" class="mt-4" />
</template>
