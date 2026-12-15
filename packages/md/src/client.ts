import { mdPath } from './path.ts'

export { mdPath }

export type PageMarkdownOptions = {
  // the fetch's credentials; 'same-origin' by default, so what gets copied is the page as the person sees it (and a
  // protected preview's cookie is sent). 'omit' copies the public page an agent reading the url would get
  credentials?: RequestCredentials
}

export type PageMarkdown = {
  // the page's markdown; one fetch, shared with preload. a failed one is forgotten, so the next call retries
  load: () => Promise<string>
  // starts the fetch early, on hover and focus; a failure has nobody to tell, so it stays quiet
  preload: () => void
}

// the twin is this site's page: //evil.test/x or https://evil.test/x would copy another site's response as if it
// were the page. outside a browser, any origin stands in for the page's
const sameOrigin = (url: string) => {
  const origin = globalThis.location?.origin ?? 'https://same.invalid'
  try {
    return new URL(url, origin).origin === origin
  } catch {
    return false
  }
}

// a page's markdown twin, for a Copy Page button, with no framework. call preload on hover and focus, so a click
// only awaits an already-settled promise: Safari drops clipboard writes that happen too long after the click
export const pageMarkdown = (
  path: string,
  { credentials = 'same-origin' }: PageMarkdownOptions = {},
): PageMarkdown => {
  let cached: Promise<string> | null = null
  const load = (): Promise<string> => {
    if (cached) return cached
    const url = mdPath(path)
    const markdown = (
      sameOrigin(url)
        ? fetch(url, { credentials })
        : Promise.reject(new Error(`${url}: not this site's page`))
    )
      .then((response) => {
        if (!response.ok) throw new Error(`${url}: ${response.status}`)
        // a login page or a file passed through is not the page's markdown
        if (!response.headers.get('content-type')?.includes('text/markdown'))
          throw new Error(`${url}: not markdown`)
        return response.text()
      })
      .catch((error: unknown) => {
        if (cached === markdown) cached = null
        throw error
      })
    cached = markdown
    return markdown
  }
  return { load, preload: () => void load().catch(() => {}) }
}

// claude-cli://open caps q at 5,000 characters; the web apps take long ones, but a prompt that links the
// markdown twin instead of pasting it stays short anyway
export const OPEN_IN_MAX = 5000

// cut at the cap, but never inside a surrogate pair, which encodeURIComponent would throw on
const capped = (prompt: string) => prompt.slice(0, OPEN_IN_MAX).replace(/[\uD800-\uDBFF]$/, '')

// "Open in" links that start a chat with a prompt. claudeCode gets its own prompt when given: claude-cli://open
// starts in the home directory, so it may need to ask which project to work in
export const openInHrefs = ({
  prompt,
  claudeCode = prompt,
}: {
  prompt: string
  claudeCode?: string
}) => ({
  claude: `https://claude.ai/new?q=${encodeURIComponent(prompt)}`,
  chatgpt: `https://chatgpt.com/?hints=search&q=${encodeURIComponent(prompt)}`,
  claudeCode: `claude-cli://open?q=${encodeURIComponent(capped(claudeCode))}`,
})
