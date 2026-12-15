// @affordances/md/astro/llms: llms.txt and llms-full.txt on demand, for a site whose pages render on demand. a page of
// the app's own serves each: src/pages/llms.txt.ts, export const prerender = false and export const GET =
// createLlmsTxtHandler({ … }), and md() then writes neither at build. each page renders in process, through astro's
// whole pipeline, as its twin does, so every on-demand page comes with its text and the links name the origin the
// file was asked for. a prerendered page isn't in that pipeline, so it's linked without its text. an all-prerendered
// site keeps md()'s files written at build. the options are functions (sections, pages), which a route of the app's
// can take and md()'s integration can't pass into the server, so the routes are the app's own
import {
  createLlmsFullHandler as serverLlmsFullHandler,
  createLlmsTxtHandler as serverLlmsTxtHandler,
  type LlmsFullOptions,
  type LlmsTxtOptions,
} from '../server/handler.ts'
import { negotiate } from '../server/rules.ts'
import { astroReader, handler, render, routes, served } from './middleware.ts'

type Context = { request: Request }
// a twin's url (llms asks for each page's) md answers here, at the url asked; a page's goes through astro's pipeline
const renderTwins = async (url: URL, init: RequestInit) => {
  const request = new Request(url, init)
  return negotiate(routes, request, astroReader.passthrough) !== undefined
    ? handler(request)
    : render(url, init)
}
const adapter = {
  routes: () => routes,
  reader: astroReader,
  render: renderTwins,
  index: () => false,
}

export const createLlmsTxtHandler =
  (options: LlmsTxtOptions = {}) =>
  ({ request }: Context) =>
    served(request, serverLlmsTxtHandler({ ...options, ...adapter }))
export const createLlmsFullHandler =
  (options: LlmsFullOptions = {}) =>
  ({ request }: Context) =>
    served(request, serverLlmsFullHandler({ ...options, ...adapter }))

export {
  type LlmsCache,
  type LlmsFetchOptions,
  type LlmsFullOptions,
  type LlmsFullPage,
  type LlmsLink,
  type LlmsSection,
  type LlmsTxtOptions,
  type Pages,
} from '../server/handler.ts'
