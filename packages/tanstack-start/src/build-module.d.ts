// the app's manifest, as the vite plugin's module gives it: typed here for the package's own build, before an app
// exists
declare module 'virtual:affordances/tanstack-start' {
  export const manifest: import('@affordances/core').Manifest
}
