# @affordances/client

Affordances in the browser, for any framework. `createAffordancesClient` loads the current page's graph, registers each available action as a WebMCP tool for browser agents, and calls actions through the page's Affordances endpoint, so they pass the same checks as any agent. `affordance()` gives the attributes that mark the controls a person would use, for agents that read the DOM. `mountDevtools` from `@affordances/client/dev` outlines them in development.

`@affordances/react` is built on it. Bindings for other frameworks wrap the same store.

```ts
import { createAffordancesClient } from '@affordances/client'

const affordances = createAffordancesClient({ path: location.pathname + location.search })
// loads the graph and registers its tools; call the returned function to unregister them
const disconnect = affordances.connect()
affordances.subscribe(({ graph }) => console.log(graph?.actions.length))
// on client-side navigation
affordances.setPath('/cart')
```

Nothing touches the network or the DOM until `connect()`, so creating the store during server rendering is safe.
