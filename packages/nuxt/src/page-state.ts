// @affordances/nuxt/page-state: usePageState() and refreshPageState(), auto-imported for the app's pages by the module.
// a page reads its own state from its own url's graph, with the page's request's cookie: on the server through nitro's
// in-process fetch (useFetch forwards the cookie), so the server render, its markdown twin and an agent read one graph
import { refreshNuxtData, useFetch, useRoute } from '#app'

const MEDIA_TYPE = 'application/vnd.affordances+json'
const keyOf = (url: string) => `affordances:${url}`
// the page's url, its query too (a search page's state reads ?q=), without the hash, which never reaches the server
const pageUrl = (fullPath: string) => fullPath.split('#')[0]!

// the page's entities, by name (cart, product, …), as its state file returns them
export const usePageState = <
  Entities extends Record<string, unknown> = Record<string, unknown>,
>() => {
  const route = useRoute()
  return useFetch<{ entities: Entities }>(() => pageUrl(route.fullPath), {
    headers: { accept: MEDIA_TYPE },
    key: () => keyOf(pageUrl(route.fullPath)),
  })
}

// after an action: the page's state again (the provider's onDelta); every page's, or one page's by its url (with its query)
export const refreshPageState = (url?: string) =>
  refreshNuxtData(url === undefined ? undefined : keyOf(pageUrl(url)))
