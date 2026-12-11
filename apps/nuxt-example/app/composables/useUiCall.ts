import { useAffordances } from '@affordances/vue'

// a person's form, through the page's client in UI mode: the form's fields (and the pressed button's name and value)
// become the action's input. while it runs, pending disables the form's buttons, as useFormStatus does in
// apps/example; the provider's onDelta then refreshes the page (refreshNuxtData). the action's refusal (stock, say)
// comes back as error. nuxt has no form actions, so this needs JS
export const useUiCall = () => {
  const { call } = useAffordances()
  const pending = ref(false)
  const error = ref<string | null>(null)
  const submit = async (event: SubmitEvent, action: string) => {
    const data = new FormData(event.currentTarget as HTMLFormElement, event.submitter)
    pending.value = true
    error.value = null
    try {
      const delta = await call(action, Object.fromEntries(data), { via: 'ui' })
      if (!delta.ok) error.value = delta.error?.message ?? 'That didn’t work.'
      return delta.ok
    } finally {
      pending.value = false
    }
  }
  return { pending, error, submit }
}
