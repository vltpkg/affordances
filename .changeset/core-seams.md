---
'@affordances/core': minor
'@affordances/next': patch
---

`@affordances/core` adds what a framework adapter needs besides the handler: `wantsGraph(request)` and `graphLink` for answering at a page's own URL, `invokeFromUi` for an action's UI path, and `@affordances/core/codegen` to read a route's `state` and `actions` files and write the manifest. `invokeFromUi` is for a framework's own server function: it has no CSRF check of its own, so don't wire it to an HTTP route as it is. `@affordances/next` is built on them, and behaves as before.
