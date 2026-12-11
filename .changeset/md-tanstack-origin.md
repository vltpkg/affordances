---
'@affordances/md': minor
---

md on TanStack Start: on-demand markdown never links from a request's Host. Its links name `md({ origin })`, then `AFFORDANCES_ORIGIN`. Otherwise they use the request's URL only where something besides the Host made it: Cloudflare Workers, or `vite dev`. Failing all of those, links are relative to the site, and the server warns once to set one. Pages still render at the request's own URL.
