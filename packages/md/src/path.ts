// a page's markdown twin: / → /index.md, /blog/post/ → /blog/post.md. no React, no Next: shared by both entries
export const mdPath = (path: string) =>
  path === '/' ? '/index.md' : `${path.replace(/\/$/, '')}.md`

// a path (with its query) on an origin, never another: joined as text, so a path a request named (//evil.example/x,
// ///x, /.//x) stays a path on that origin rather than becoming a host, as new URL(path, origin) would read it. one
// without its leading / gets one (@evil.example would be userinfo), and the final url's origin is checked
export const onOrigin = (origin: string, path: string): URL => {
  const own = new URL(origin).origin
  const url = new URL(`${own}${path.startsWith('/') ? path : `/${path}`}`)
  if (url.origin !== own)
    throw new TypeError(`[affordances-md] ${JSON.stringify(path)} isn't a path on ${own}`)
  return url
}
