// the module the vite plugin gives the handle: the graph files kit's routes hold, and the plugin's options
declare module 'virtual:affordances/sveltekit' {
  export const modules: Record<string, Record<string, unknown>>
  export const build: { name?: string; pathsOrigin?: string }
}
// kit's own modules, as much of them as this reads
declare module '$app/server' {
  export const getRequestEvent: () => { request: Request; cookies: unknown }
}
