---
'@affordances/md': minor
---

md on SvelteKit: on-demand markdown never links from a request's Host. Its links name `AFFORDANCES_ORIGIN`, then `paths.origin`. Otherwise they use the request's URL only where something besides the Host made it: adapter-node's `ORIGIN`, Cloudflare Workers, or `vite dev`. Failing all of those, links are relative to the site, and the server warns once to set one.
