// md's markers as astro components: each renders the element md/react's does (the same attributes, in the same order),
// on the server, with no js. they ship as source, as astro components do; astro compiles them in the app
export { default as AgentMain } from './AgentMain.astro'
export { default as AgentOnly } from './AgentOnly.astro'
export { default as AgentSkip } from './AgentSkip.astro'
export { default as AgentSlot } from './AgentSlot.astro'
export { default as AgentText } from './AgentText.astro'
