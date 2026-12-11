---
'@affordances/client': minor
'@affordances/react': minor
---

A person's own control can call an action in UI mode: `call(name, input, { via: 'ui' })` asks the endpoint for a server action's rules, and the endpoint grants them to a same-origin browser call. The response says which mode ran, in the `x-affordances-via` header.

- **No confirm:** a UI call never runs the confirm loop. If the endpoint ran it under agent rules instead, the client warns once in development and returns the response as it is.
- **Redirects:** an `onDelta` handler owns redirects, as a Next.js app's `router.push(delta.redirect)` does. Without one, a UI call's `redirect` is followed with `location.assign`, as a server action's would be, if it's an http(s) URL; an agent's call only reports it.
- **WebMCP tools** never ask for UI mode.
- **React:** `useAffordances().call` takes the same options, and `CallOptions` is exported from `@affordances/react`. The provider's props are unchanged. Next.js apps are unchanged too: their controls use server actions.
- **Another page's action:** `call` takes `path`, the page whose action it is (the current page by default). Use it for a control every page shows, such as a footer's signup, whose action lives on one route. The client resolves it as the browser's URL parser does and sends the result's path and query, never the string. It refuses, before anything is sent, a path that doesn't start with `/`, one that holds a backslash or a control character, and anything that resolves to another origin. The URL the call is finally sent to, after `endpoint`, must be on this site too, so `path` can't be used with an `endpoint` that maps calls to another origin. So a call can't be pointed at another site.
