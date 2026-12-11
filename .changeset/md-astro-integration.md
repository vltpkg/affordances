---
'@affordances/md': minor
---

`@affordances/md/astro` is md on Astro, as an integration: `integrations: [md()]` in `astro.config`.

- **Prerendered pages,** Astro's default: md writes each page's twin as a file beside its HTML at build, and adds `<link rel="alternate" type="text/markdown">` to its head.
- **On-demand pages:** md's middleware answers the twin at the page's own URL (`/x.md`, or `Accept: text/markdown`) and adds the page's `Link` header. The page renders in process, in Astro's own pipeline, so a page gated in `src/middleware.ts` is gated for its Markdown too.
- **The llms files:** `llms.txt` and `llms-full.txt` are written at build from the twins.
- **Options:** `md()` takes `link`, `exclude`, `literalMd`, `aliases` and `llms`. A route's `markdown.ts` is Next.js only for now.

The markers are `@affordances/md/astro/components`.
