// astro/fetch in the tests (see vitest.config.ts): astro's in-process pipeline, as a function a test sets
export class FetchState {
  constructor(readonly request: Request) {}
}

let pipeline: (request: Request) => Promise<Response> = async () =>
  new Response('', { status: 404 })
export const setPipeline = (given: typeof pipeline) => {
  pipeline = given
}
export const astro = (state: FetchState) => pipeline(state.request)
