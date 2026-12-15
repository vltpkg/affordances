---
'@affordances/md': minor
---

New entry: `@affordances/md/client`, Copy Page without a framework. `pageMarkdown(path, { credentials })` returns `load` and `preload` for a page's Markdown twin, with the same one-fetch, same-origin and Markdown-only rules as `usePageMarkdown`. `mdPath`, `openInHrefs` and `OPEN_IN_MAX` come from it too. `usePageMarkdown` from `@affordances/md/react/client` is now built on it, and works as before.
