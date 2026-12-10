<script lang="ts">
  import { cn } from 'cn'
  import { buttonVariants, input } from '#lib/ui.ts'

  // nothing sends mail in the demo, so a signup only thanks the person
  let done = $state(false)
</script>

<form
  onsubmit={(event) => {
    event.preventDefault()
    done = true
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
  <p aria-live="polite" class="mt-2 min-h-5 text-xs text-muted-foreground">
    {#if done}Thanks. You’ll hear from us when the next run is ready.{/if}
  </p>
</form>
