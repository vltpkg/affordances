---
'@affordances/md': minor
---

md on Nuxt: on-demand markdown never links from a request's Host. Its links name md's `site`, then `AFFORDANCES_ORIGIN`, then `runtimeConfig.public.siteUrl` (`NUXT_PUBLIC_SITE_URL`). Otherwise they use the request's URL only on Cloudflare Workers or under `nuxt dev`. Failing all of those, links are relative to the site, and the server warns once.
