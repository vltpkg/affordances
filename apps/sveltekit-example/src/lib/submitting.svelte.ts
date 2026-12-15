import type { SubmitFunction } from '$app/forms'

// use:enhance for a form whose buttons disable while it submits, as useFormStatus does in apps/example.
// kit's default update follows: it applies the result, resets the form and reruns the loads. `after` runs once it
// has: the page's form actions changed the store, so the page's graph (and its WebMCP tools) refetches
export const submitting = (after?: () => unknown) => {
  let pending = $state(false)
  const enhance: SubmitFunction = () => {
    pending = true
    return async ({ update }) => {
      await update()
      pending = false
      await after?.()
    }
  }
  return {
    get pending() {
      return pending
    },
    enhance,
  }
}
