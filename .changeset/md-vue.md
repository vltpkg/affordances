---
'@affordances/md': minor
---

New entry: `@affordances/md/vue`, md's markers as Vue components: `AgentMain`, `AgentSkip`, `AgentOnly`, `AgentText` and `AgentSlot`, with the same props as `@affordances/md/react`'s. Each renders the same `<affordances-md>` element on the server, and md reads it the same way. They're render functions, so they need no `isCustomElement` option: a template's `<affordances-md>` does, because without it Vue's production server render drops the marker. Vue writes a bare `hidden` and `data-block`, and its own entity for `'`; the parsed element is the same as React's. `vue` is an optional peer dependency.
