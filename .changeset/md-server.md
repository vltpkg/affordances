---
'@affordances/md': minor
---

Add `@affordances/md/server`: the Markdown route, `llms.txt` and `llms-full.txt` handlers, their rules (`negotiate`, `linkFor`, twin URLs) and the `markdown.ts` codegen, for any framework. An adapter gives it the app's routes, how a page is rendered (fetched over the network by default, or in process through the app's own middleware), and how its framework's output reads. `renderToFile` gives a prerendered page's twin, for an adapter to write at build time. `@affordances/md/next` is now built on it, and behaves as before.
