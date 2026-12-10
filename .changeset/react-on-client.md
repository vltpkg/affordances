---
'@affordances/react': minor
---

`@affordances/react` is now built on `@affordances/client`, a new dependency, and its API is unchanged. A few behaviours differ:

- `useAffordances().call` and `refresh` keep the same identity for the provider's lifetime, instead of changing when `path` does.
- A graph load for a new path cancels the one in flight, so a slow response for an earlier page no longer replaces a newer graph.
- `<AffordancesDevtools>` renders an empty `display: contents` element that holds its overlay, and also outlines controls that carry the `data-affordances-*` attributes themselves.
