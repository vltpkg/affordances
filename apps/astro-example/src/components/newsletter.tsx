import { useState } from 'react'
import { affordance } from '@affordances/client'
import { Button } from '@affordances/ui/components/button'
import { Input } from '@affordances/ui/components/input'
import { call } from '@/lib/client'
import { useHydrated } from './submit-button'

// a person's signup: 'subscribe' has no expose, so it isn't in any graph and no agent can call it. a person's own
// form gets it through UI mode. it's '/''s action, and the footer is on every page, so the call names that page. the
// demo only records the address; nothing sends mail
export const Newsletter = () => {
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string>()
  // the form's action is a function, so it can't submit until the island hydrates
  const ready = useHydrated()
  return (
    <form
      {...affordance('subscribe')}
      action={async (formData) => {
        const delta = await call('subscribe', Object.fromEntries(formData), '/')
        setDone(delta.ok)
        // the schema's refusal names no field; the email is the only one
        setError(
          delta.ok
            ? undefined
            : delta.error?.code === 'invalid_input'
              ? 'Enter a valid email address.'
              : delta.error?.message,
        )
      }}
      className="mt-4"
    >
      <label htmlFor="newsletter-email" className="sr-only">
        Email
      </label>
      <div className="flex gap-2">
        <Input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          disabled={done}
          aria-invalid={error ? true : undefined}
          className="h-8"
        />
        <Button type="submit" variant="outline" size="lg" disabled={done || !ready}>
          Subscribe
        </Button>
      </div>
      <p
        aria-live="polite"
        role={error ? 'alert' : undefined}
        className="mt-2 min-h-5 text-xs text-muted-foreground"
      >
        {error ?? (done && 'Thanks. You’ll hear from us when the next run is ready.')}
      </p>
    </form>
  )
}
