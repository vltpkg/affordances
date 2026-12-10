---
'@affordances/md': patch
'@affordances/next': patch
---

On Next.js 16.0 to 16.4, a page using `cacheComponents` that Next itself sends a preload `Link` for (a `next/font` font or a stylesheet, as most sites' pages are) gains another copy of each other `Link` header value every time it regenerates, until the header is too large to serve. It's Next's, fixed in 16.5.0. `md()` and `withAffordances` now warn once when they load an app that's affected: one that sets a `Link`, uses `cacheComponents`, and has Next.js 16.0 to 16.4 installed. Upgrade to Next.js 16.5.0 or later; until then, `md({ link: false })` turns off md's `Link` header.
