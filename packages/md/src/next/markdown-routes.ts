// @affordances/md/routes: md() aliases this to the app's generated .affordances/md.ts when the app has a
// markdown.ts; without one, there are none
import type { MarkdownRoutes } from '../server/handler.ts'

export const routes: MarkdownRoutes | undefined = undefined
