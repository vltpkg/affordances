<script setup lang="ts">
import { cn } from 'cn'
import { input } from '~/utils/ui'

// the header and the search page each carry one, so the id is theirs to pick.
// a plain GET form to /search; with js it navigates on the client, as next/form does in apps/example
const props = withDefaults(defineProps<{ id?: string; value?: string; class?: string }>(), {
  id: 'q',
  value: '',
})

const go = (event: SubmitEvent) => {
  const q = new FormData(event.currentTarget as HTMLFormElement).get('q')
  return navigateTo({ path: '/search', query: { q: typeof q === 'string' ? q : '' } })
}
</script>

<template>
  <search :class="cn('w-full sm:w-64', props.class)">
    <form action="/search" @submit.prevent="go">
      <label :for="id" class="sr-only">Search</label>
      <input
        :id="id"
        name="q"
        type="search"
        placeholder="Search products"
        :value="value"
        :class="cn(input, 'h-8')"
      />
    </form>
  </search>
</template>
