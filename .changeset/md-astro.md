---
'@affordances/md': minor
---

New entry: `@affordances/md/astro/components`, md's markers as Astro components: `AgentMain`, `AgentSkip`, `AgentOnly`, `AgentText` and `AgentSlot`, with the same props as `@affordances/md/react`'s. Each renders the same `<affordances-md>` element on the server, with no JS, and md reads it the same way. Astro writes a bare `hidden` and `data-block` where React writes `hidden=""` and `data-block=""`, and it escapes attribute values its own way; the parsed element is the same. The components ship as source, as Astro components do. `astro` is an optional peer dependency.
