---
'@affordances/md': minor
---

New entry: `@affordances/md/svelte`, md's markers as Svelte components: `AgentMain`, `AgentSkip`, `AgentOnly`, `AgentText` and `AgentSlot`, with the same props as `@affordances/md/react`'s (children as a snippet). Each renders the same `<affordances-md>` element on the server, and md reads it the same way. Svelte writes `hidden=""` and `data-block=""` as React does, and leaves an attribute's `'` and `>` unescaped; the parsed element is the same. The components ship as `.svelte` files built with `@sveltejs/package`, with a `svelte` export condition. `svelte` is an optional peer dependency. For Copy Page, use `pageMarkdown` from `@affordances/md/client`: `$derived(pageMarkdown(path))` keeps one loader per path.
