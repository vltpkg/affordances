// the module md's nuxt module gives nitro, for the server code's import
declare module '#affordances-md/nuxt' {
  export const build: import('./build.ts').Build
}
