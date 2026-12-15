import { useRef } from 'react'
import { pageMarkdown, type PageMarkdown, type PageMarkdownOptions } from '../client.ts'

export { mdPath, OPEN_IN_MAX, openInHrefs, type PageMarkdownOptions } from '../client.ts'

// a page's markdown twin, for a Copy Page button: @affordances/md/client's pageMarkdown, kept across renders for
// the current path. a failed fetch drops it, so the retry uses the options of the render that retries
export const usePageMarkdown = (path: string, options: PageMarkdownOptions = {}) => {
  const cached = useRef<{ path: string; page: PageMarkdown } | null>(null)
  const load = (): Promise<string> => {
    if (cached.current?.path !== path) cached.current = { path, page: pageMarkdown(path, options) }
    const current = cached.current
    return current.page.load().catch((error: unknown) => {
      if (cached.current === current) cached.current = null
      throw error
    })
  }
  // the click reports a failure; a failed preload has nobody to tell
  const preload = () => void load().catch(() => {})
  return { load, preload }
}
