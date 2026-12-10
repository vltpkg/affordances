---
'@affordances/core': minor
'@affordances/next': patch
---

`@affordances/core` adds what a framework adapter needs besides the handler: `wantsGraph(request)` and `graphLink` for answering at a page's own URL, `invokeFromUi` for an action's UI path, and `@affordances/core/codegen` to read a route's `state` and `actions` files and write the manifest. `@affordances/next` is built on them, and behaves as before.
