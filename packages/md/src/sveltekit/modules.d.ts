// the modules md/sveltekit imports from the app: md()'s plugin's build, and kit's route list. typed here, as much as
// md reads, for the package's own build, before an app exists
declare module 'virtual:affordances-md/sveltekit' {
  export const build: import('./build.ts').Build
}
declare module '$app/manifest' {
  export const routes: { id: string; page: boolean; endpoint: boolean }[]
  export const prerendered: { path: string }[]
}
declare module '$app/env' {
  export const building: boolean
  export const dev: boolean
}
