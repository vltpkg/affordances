import type { SubmitFunction } from '$app/forms'

// use:enhance for a form whose buttons disable while it submits, as useFormStatus does in apps/example.
// kit's default update follows: it applies the result, resets the form and reruns the loads
export const submitting = () => {
  let pending = $state(false)
  const enhance: SubmitFunction = () => {
    pending = true
    return async ({ update }) => {
      await update()
      pending = false
    }
  }
  return {
    get pending() {
      return pending
    },
    enhance,
  }
}
