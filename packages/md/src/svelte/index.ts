// md's markers as svelte components: each renders the element md/react's does (the same attributes, in the same order),
// on the server. built with @sveltejs/package; svelte compiles them in the app. Copy Page needs no wrapper here:
// pageMarkdown from @affordances/md/client, held with $derived(pageMarkdown(path)), keeps one loader per path
export { default as AgentMain } from './AgentMain.svelte'
export { default as AgentOnly } from './AgentOnly.svelte'
export { default as AgentSkip } from './AgentSkip.svelte'
export { default as AgentSlot } from './AgentSlot.svelte'
export { default as AgentText } from './AgentText.svelte'
