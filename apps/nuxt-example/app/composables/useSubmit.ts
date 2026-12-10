// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)

// a form's submit, posted to a server/api route as form data. while it runs, pending disables the form's
// buttons, as useFormStatus does in apps/example; after it, every page's data refetches (the header's count too).
// the route's refusal (stock, say) comes back as error
export const useSubmit = () => {
  const pending = ref(false)
  const error = ref<string | null>(null)
  const submit = async (event: SubmitEvent, path: string) => {
    // the pressed button's name and value come with the form data
    const data = new FormData(event.currentTarget as HTMLFormElement, event.submitter)
    pending.value = true
    error.value = null
    try {
      await $fetch(path, { method: 'POST', body: data })
      return true
    } catch (failure) {
      const { statusMessage, message } = failure as { statusMessage?: string; message?: string }
      error.value = statusMessage ?? message ?? String(failure)
      return false
    } finally {
      await refreshNuxtData()
      pending.value = false
    }
  }
  return { pending, error, submit }
}
