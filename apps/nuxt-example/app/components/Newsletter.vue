<script setup lang="ts">
import { cn } from 'cn'
import { buttonVariants, input } from '~/utils/ui'

// nothing sends mail in the demo, so a signup only thanks the person
const done = ref(false)
</script>

<template>
  <form class="mt-4" @submit.prevent="done = true">
    <label for="newsletter-email" class="sr-only">Email</label>
    <div class="flex gap-2">
      <input
        id="newsletter-email"
        name="email"
        type="email"
        autocomplete="email"
        placeholder="you@example.com"
        required
        :disabled="done"
        :class="cn(input, 'h-8')"
      />
      <button
        type="submit"
        :disabled="done"
        :class="buttonVariants({ variant: 'outline', size: 'lg' })"
      >
        Subscribe
      </button>
    </div>
    <p aria-live="polite" class="mt-2 min-h-5 text-xs text-muted-foreground">
      <template v-if="done">Thanks. You’ll hear from us when the next run is ready.</template>
    </p>
  </form>
</template>
