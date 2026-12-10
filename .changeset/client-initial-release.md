---
'@affordances/client': minor
---

New package: `@affordances/client`, Affordances in the browser for any framework. `createAffordancesClient` loads the current page's graph, registers each available action as a WebMCP tool, and calls actions through the page's Affordances endpoint, with the person asked before a `confirm` action runs. Nothing touches the network or the DOM until `connect()`, so the store can be created during server rendering. `affordance(name, input)` gives the attributes that mark a control for DOM-reading agents, and `mountDevtools` from `@affordances/client/dev` outlines them in development. `@affordances/react` is built on it.
