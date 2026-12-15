---
'@affordances/md': minor
---

Add an `exclude` option: URLs md leaves alone, as Next sources (`md({ exclude: ['/admin/:path*', '/payload-api/:path*'] })`). An excluded URL gets no twin (`.md` and `Accept: text/markdown` get what they'd get without md), no `Link` header, and no entry in `llms.txt` or `llms-full.txt`. It wins over `literalMd`, aliases and a route's `markdown.ts`. It's in `@affordances/md/server`, so every adapter gets it; `@affordances/md/next` takes it in `md()` and `withMd`.
