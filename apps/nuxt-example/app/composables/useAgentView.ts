// the Agent view switch (the TanStack example's): per tab, for the session, so it survives navigation and reloads but
// not a new tab. one ref for the app, written only in the browser (on mount and on click), so the server's copy, which
// requests share, stays false and the server always renders the page
const key = 'affordances-agent-view'
const on = ref(false)

export const useAgentView = () => {
  onMounted(() => {
    try {
      on.value = sessionStorage.getItem(key) === '1'
    } catch {}
  })
  const set = (next: boolean) => {
    on.value = next
    try {
      sessionStorage.setItem(key, next ? '1' : '0')
    } catch {}
  }
  return { on: readonly(on), set }
}
