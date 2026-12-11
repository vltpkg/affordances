---
'@affordances/md': minor
---

md on Astro: on-demand llms files, a markdown 404 for a missing page, and links that only name a trusted origin.

- **`@affordances/md/astro/llms`** has `createLlmsTxtHandler` and `createLlmsFullHandler`, for a site whose pages render on demand. Each page renders in process with its text, as its twin does. Serve them as `src/pages/llms.txt.ts` and `llms-full.txt.ts`, and md writes neither file at build.
- **A missing page's twin** (a page that returns an empty 404) is a markdown 404, not Astro's 404 page.
- **Links name an origin Astro trusted.** Astro builds a request's URL from its Host only when `security.allowedDomains` matches, else from localhost. So a twin's and the llms files' links use the request's URL only when Astro trusted it; otherwise `AFFORDANCES_ORIGIN`, then `site`'s origin, else no origin at all. They never use the Host the request was sent to.
