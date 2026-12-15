<script lang="ts">
  import { affordance, getAffordances } from '@affordances/svelte'
  import { cn } from 'cn'
  import { buttonVariants, input } from '#lib/ui.ts'

  // a person's signup: 'subscribe' has no expose, so it isn't in any graph and no agent can call it. a person's own
  // form gets it through UI mode, which needs JS. it's '/''s action, and the footer is on every page, so the call
  // names that page. the demo only records the address; nothing sends mail
  const { call } = getAffordances()
  let done = $state(false)
  let error = $state<string>()
</script>

<form
  {...affordance('subscribe')}
  onsubmit={async (event) => {
    event.preventDefault()
    const email = new FormData(event.currentTarget).get('email')
    const delta = await call('subscribe', { email }, { via: 'ui', path: '/' })
    done = delta.ok
    // the schema's refusal names no field; the email is the only one
    error = delta.ok
      ? undefined
      : delta.error?.code === 'invalid_input'
        ? 'Enter a valid email address.'
        : delta.error?.message
  }}
  class="mt-4"
>
  <label for="newsletter-email" class="sr-only">Email</label>
  <div class="flex gap-2">
    <input
      id="newsletter-email"
      name="email"
      type="email"
      autocomplete="email"
      placeholder="you@example.com"
      required
      disabled={done}
      aria-invalid={error ? true : undefined}
      class={cn(input, 'h-8')}
    />
    <button
      type="submit"
      disabled={done}
      class={buttonVariants({ variant: 'outline', size: 'lg' })}
    >
      Subscribe
    </button>
  </div>
  <p
    aria-live="polite"
    role={error ? 'alert' : undefined}
    class="mt-2 min-h-5 text-xs text-muted-foreground"
  >
    {#if error}{error}{:else if done}Thanks. You’ll hear from us when the next run is ready.{/if}
  </p>
</form>
