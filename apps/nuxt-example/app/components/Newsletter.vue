<script setup lang="ts">
import { affordance, useAffordances } from '@affordances/vue'
import { cn } from 'cn'
import { buttonVariants, input } from '~/utils/ui'

// a person's signup: 'subscribe' has no expose, so it isn't in any graph and no agent can call it. a person's own
// form gets it through UI mode, which needs JS. it's '/''s action, and the footer is on every page, so the call names
// that page. the demo only records the address; nothing sends mail
const { call } = useAffordances()
const done = ref(false)
const error = ref<string>()

const subscribe = async (event: SubmitEvent) => {
  const email = new FormData(event.currentTarget as HTMLFormElement).get('email')
  const delta = await call('subscribe', { email }, { via: 'ui', path: '/' })
  done.value = delta.ok
  // the schema's refusal names no field; the email is the only one
  error.value = delta.ok
    ? undefined
    : delta.error?.code === 'invalid_input'
      ? 'Enter a valid email address.'
      : delta.error?.message
}
</script>

<template>
  <form v-bind="affordance('subscribe')" class="mt-4" @submit.prevent="subscribe">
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
        :aria-invalid="error ? true : undefined"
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
    <p
      aria-live="polite"
      :role="error ? 'alert' : undefined"
      class="mt-2 min-h-5 text-xs text-muted-foreground"
    >
      {{ error ?? (done ? 'Thanks. You’ll hear from us when the next run is ready.' : '') }}
    </p>
  </form>
</template>
