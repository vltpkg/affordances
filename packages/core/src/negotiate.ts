import { MEDIA_TYPE } from '@affordances/protocol'

// whether a request asks for its page's graph rather than the page: Accept (a GET) or Content-Type (a POST) naming the
// media type, or ?affordances=1. the conditions next's rewrites encode, for an adapter whose middleware answers at the
// page's own url
export const wantsGraph = (request: Request) =>
  Boolean(request.headers.get('accept')?.includes(MEDIA_TYPE)) ||
  Boolean(request.headers.get('content-type')?.includes(MEDIA_TYPE)) ||
  new URL(request.url).searchParams.has('affordances')

// the Link value an html page whose route has a graph answers with, so an agent can find it
export const graphLink = '<?affordances=1>; rel="affordances"'
