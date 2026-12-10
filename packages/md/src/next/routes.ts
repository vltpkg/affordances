// the app's pages, found at build time by md() so llms.txt and the Link header work without the Affordances index.
// node:fs is loaded only when md() runs in next.config, so the route handlers that share this entry stay edge-safe

import {
  checkAliases,
  compileDestination,
  linkSources,
  list,
  once,
  perEnv,
  publicPattern,
  routeSegment,
  sourceParams,
  sourceRegex,
  strings,
  isString,
  toSource,
} from '../server/patterns.ts'
import {
  EXPORTS,
  emptyMarkdownRoutes,
  renderMarkdownRoutes,
  type Problem,
  unfitExports,
} from '../server/codegen.ts'
import type { MdRoutes } from '../server/rules.ts'

export {
  checkAliases,
  compileDestination,
  linkSources,
  once,
  perEnv,
  publicPattern,
  routeSegment,
  sourceParams,
  sourceRegex,
  toSource,
}

// passed from next.config to the handlers through next's `env`, which inlines it at build time
export const ROUTES_ENV = 'AFFORDANCES_MD_ROUTES'

const PAGE = /^page\.(tsx|ts|jsx|js|mdx|md)$/
const MARKDOWN = /^markdown\.(tsx|ts|js)$/
const HANDLER = /^route\.(tsx|ts|jsx|js)$/
// next's metadata routes, route handlers too though not named route.ts: their url, from the file's name
const METADATA: [RegExp, (name: string) => string][] = [
  [/^(sitemap)\.(tsx|ts|jsx|js)$/, () => 'sitemap.xml'],
  [/^(robots)\.(tsx|ts|jsx|js)$/, () => 'robots.txt'],
  [/^(manifest)\.(tsx|ts|jsx|js)$/, () => 'manifest.webmanifest'],
  [/^(opengraph-image|twitter-image|icon|apple-icon)\.(tsx|ts|jsx|js)$/, (name) => name],
]

// app/ or src/app/ under the project root
export const findAppDir = (root: string) => {
  const fs = process.getBuiltinModule?.('node:fs')
  const path = process.getBuiltinModule?.('node:path')
  return ['app', 'src/app']
    .map((dir) => path?.join(root, dir))
    .find((dir) => dir && fs?.existsSync(dir))
}

const EMPTY = emptyMarkdownRoutes('app/**/markdown.ts')

// a route's markdown.ts: the file relative to the project root, without its extension
export type MarkdownFile = { route: string; file: string }
// what md() reports about a markdown.ts, and the generated check repeats so tsc stops on it: a file that isn't one,
// left out
export type { Problem } from '../server/codegen.ts'
export { unfitExports } from '../server/codegen.ts'

const unfitMessage = (file: string, route: string, names: string[]) =>
  `${file} has none of the exports a markdown.ts next to a page uses (${EXPORTS.join(', ')}): it exports ${names.join(', ')}. So it's left out, and ${route} converts from its HTML. If it isn't for @affordances/md, move it out of app/ or rename it.`

// app/(shop)/products/[slug]/page.tsx → /products/[slug]. skipped: _private folders, @slots (they render into
// their parent's url), intercepting routes, and api/, which the markdown rewrites never reach. a markdown.ts next to
// a page is recorded too; one without a page has no url, so it's left out with a warning, and one that has none of the
// exports a markdown.ts uses is left out with an error, which the generated check repeats so tsc stops on it
export const scanApp = (
  root: string,
): { pages: string[]; markdown: MarkdownFile[]; problems: Problem[]; handlers: string[] } => {
  const fs = process.getBuiltinModule?.('node:fs')
  const path = process.getBuiltinModule?.('node:path')
  const app = findAppDir(root)
  if (!fs || !path || !app) {
    // the Link headers and the default llms lists come from here; say why they'd be empty
    console.warn(
      `[affordances-md] ${fs ? `no app/ directory in ${root}; pass md({ root })` : 'reading app/ needs Node 20.16 or later'}, so pages get no Link header and llms.txt lists none by default`,
    )
    return { pages: [], markdown: [], problems: [], handlers: [] }
  }
  const pages: string[] = []
  // route handlers outside api/ (/llms.txt, /og/[slug]), which the Accept rewrite leaves alone
  const handlers: string[] = []
  const markdown: MarkdownFile[] = []
  const problems: Problem[] = []
  const walk = (dir: string, segments: string[]) => {
    const children = fs.readdirSync(dir, { withFileTypes: true })
    const route = `/${segments.join('/')}`
    const page = children.some((child) => child.isFile() && PAGE.test(child.name))
    if (page) pages.push(route)
    else if (children.some((child) => child.isFile() && HANDLER.test(child.name)))
      handlers.push(route)
    for (const child of children)
      for (const [file, url] of METADATA) {
        const name = child.isFile() && file.exec(child.name)?.[1]
        if (name) handlers.push(`${route === '/' ? '' : route}/${url(name)}`)
      }
    const own = children.find((child) => child.isFile() && MARKDOWN.test(child.name))
    if (own) {
      const file = path.join(dir, own.name)
      const relative = path.relative(root, file)
      if (!page)
        console.warn(`[affordances-md] ${relative} has no page.tsx next to it, so it's ignored`)
      else {
        // a file that can't be read is taken as it is, as before: the import or the generated check says what's wrong
        let names: string[] | undefined
        try {
          names = unfitExports(fs.readFileSync(file, 'utf8'))
        } catch {
          names = undefined
        }
        if (names) {
          const message = unfitMessage(relative.split(path.sep).join('/'), route, names)
          console.error(`[affordances-md] ${message}`)
          problems.push({ route, message })
        } else markdown.push({ route, file: relative.replace(/\.[jt]sx?$/, '') })
      }
    }
    for (const child of children) {
      const name = child.name
      if (!child.isDirectory() || /^[_@]|^\(\.|^node_modules$/.test(name)) continue
      if (!segments.length && name === 'api') continue
      walk(path.join(dir, name), /^\(.*\)$/.test(name) ? segments : [...segments, name])
    }
  }
  walk(app, [])
  return {
    pages: pages.toSorted((a, b) => a.localeCompare(b)),
    markdown: markdown.toSorted((a, b) => a.route.localeCompare(b.route)),
    problems: problems.toSorted((a, b) => a.route.localeCompare(b.route)),
    handlers: handlers.toSorted((a, b) => a.localeCompare(b)),
  }
}

// public/'s files, which next serves before any dynamic page, so a root catch-all never gets a twin for them: each
// file's url as a request asks for it (percent-encoded, as next matches a source), or a folder's, `/images/*.png|.jpg`,
// for its files of those extensions only ('' for a name with none), so a page under the same name (/images/gallery,
// /docs/next.js) keeps its twin. symlinks are followed. the folder holding the most files is folded first, until the
// pattern hasTwin and the Link rules share fits PUBLIC_BUDGET, which keeps the env value next inlines small too
export const PUBLIC_ENV = 'AFFORDANCES_MD_PUBLIC'
const PUBLIC_BUDGET = 2000
// publicDir is public/ on next; vite's publicDir, which an app can move, elsewhere
export const scanPublic = (root: string, publicDir = 'public'): string[] => {
  const fs = process.getBuiltinModule?.('node:fs')
  const path = process.getBuiltinModule?.('node:path')
  const dir = path?.join(root, publicDir)
  if (!fs || !path || !dir || !fs.existsSync(dir)) return []
  const files: string[] = []
  const seen = new Set<string>()
  const walk = (at: string, url: string) => {
    let real: string
    try {
      real = fs.realpathSync(at)
    } catch {
      return
    }
    // a link back up the tree is walked once
    if (seen.has(real)) return
    seen.add(real)
    for (const child of fs.readdirSync(at, { withFileTypes: true })) {
      const next = path.join(at, child.name)
      let folder = child.isDirectory()
      if (child.isSymbolicLink())
        try {
          folder = fs.statSync(next).isDirectory()
        } catch {
          continue
        }
      if (folder) walk(next, `${url}/${child.name}`)
      else files.push(asRequested(`${url}/${child.name}`))
    }
  }
  walk(dir, '')
  // each folder's files, counted once
  const under = new Map<string, string[]>()
  for (const file of files) {
    const parts = file.split('/').slice(1, -1)
    for (let i = 1; i <= parts.length; i += 1) {
      const folder = `/${parts.slice(0, i).join('/')}/`
      const held = under.get(folder)
      if (held) held.push(file)
      else under.set(folder, [file])
    }
  }
  // the most files first, the deepest of those that hold the same. each fold takes its folder's files out of the
  // pattern and puts one entry in, its length kept as it goes, so no step rebuilds the whole pattern
  const order = [...under].toSorted(
    (x, y) => y[1].length - x[1].length || y[0].length - x[0].length,
  )
  const entries = new Set(files)
  const folded: string[] = []
  let length = publicPattern(files).length
  const fold = (folder: string, inside: string[]) => {
    for (const file of inside) if (entries.delete(file)) length -= publicPattern([file]).length + 1
    for (const entry of folded.filter((other) => other.startsWith(folder))) {
      entries.delete(entry)
      length -= publicPattern([entry]).length + 1
    }
    const kinds = [
      ...new Set(
        inside.map((file) => /\.[^./]*$/.exec(file.slice(file.lastIndexOf('/')))?.[0] ?? ''),
      ),
    ]
    const entry = `${folder}*${kinds.toSorted().join('|')}`
    entries.add(entry)
    folded.push(entry)
    length += publicPattern([entry]).length + 1
  }
  for (const [folder, inside] of order) {
    if (length <= PUBLIC_BUDGET) break
    // already inside a folded folder
    if (!folded.some((entry) => folder.startsWith(entry.slice(0, entry.indexOf('*')))))
      fold(folder, inside)
  }
  // folders side by side at the top that still don't fit: public/ itself, by kind of file
  if (length > PUBLIC_BUDGET) fold('/', files)
  return [...entries].toSorted((x, y) => x.localeCompare(y))
}
// a public/ path as a request's pathname has it
const asRequested = (name: string) => {
  const url = new URL('http://public')
  url.pathname = name
  return url.pathname
}
// .affordances/md.ts: one lazy import per route's markdown.ts, which @affordances/md/routes is aliased to. written
// only when it changed, so watchers don't loop. its path, or undefined when there's no markdown.ts
export const writeMarkdownRoutes = (
  root: string,
  files: MarkdownFile[],
  problems: Problem[] = [],
  // next.config's cacheLife profiles beyond next's own, which a publicCache may name too
  profiles: string[] = [],
) => {
  const fs = process.getBuiltinModule?.('node:fs')
  const path = process.getBuiltinModule?.('node:path')
  if (!fs || !path) return undefined
  const out = path.join(root, '.affordances', 'md.ts')
  // nothing left (the last markdown.ts removed, or the one md() reported moved as it said): a file from an earlier
  // build would keep its routes and its errors, so it's rewritten empty. no alias, so no markdown.ts runs
  if (!(files.length || problems.length)) {
    try {
      if (fs.existsSync(out) && fs.readFileSync(out, 'utf8') !== EMPTY) fs.writeFileSync(out, EMPTY)
    } catch (error) {
      console.warn(
        `[affordances-md] couldn't empty .affordances/md.ts (${errorCode(error)}), which still checks the markdown.ts files of an earlier build. Delete it, or make .affordances/ writable.`,
      )
    }
    return undefined
  }
  const code = renderMarkdownRoutes({
    files: files.map(({ route, file }) => ({
      route,
      specifier: `../${file.split(path.sep).join('/')}`,
    })),
    problems,
    profiles,
    source: 'app/**/markdown.ts',
    types: '@affordances/md/next',
  })
  // a read-only tree (a sandbox, a checkout owned by another user, a read-only image layer) never stops the config from
  // loading: with the file from an earlier build, that one is used; without one, no markdown.ts runs and pages convert
  try {
    fs.mkdirSync(path.dirname(out), { recursive: true })
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== code) fs.writeFileSync(out, code)
  } catch (error) {
    const stale = fs.existsSync(out)
    console.warn(
      `[affordances-md] couldn't write .affordances/md.ts (${errorCode(error)}), so ${stale ? 'the one already there is used, and a markdown.ts added or removed since it was written is missed' : 'no markdown.ts runs and pages are converted from their HTML'}. Make .affordances/ writable for next dev and next build.`,
    )
    if (!stale) return undefined
  }
  sayInclude(path.join(root, 'tsconfig.json'))
  return out
}

// an fs error's code (EACCES, EROFS), for a warning
const errorCode = (error: unknown) =>
  (typeof error === 'object' && error !== null && 'code' in error && String(error.code)) ||
  String(error)

export const GENERATED = '.affordances/**/*.ts'

// the index of a comment's last character when one starts at i (// up to its line's end, /* to */), else undefined
const commentEnd = (text: string, i: number) => {
  if (text[i] !== '/') return undefined
  if (text[i + 1] === '/') {
    const line = text.indexOf('\n', i)
    return (line < 0 ? text.length : line) - 1
  }
  if (text[i + 1] !== '*') return undefined
  const end = text.indexOf('*/', i + 2)
  if (end < 0) throw new SyntaxError('Unterminated comment')
  return end + 1
}

// tsconfig.json's text with its comments and trailing commas taken out, for JSON.parse. strings are kept as they are
const plainJson = (text: string) => {
  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const comment = commentEnd(text, i)
    if (comment !== undefined) i = comment
    else if (text[i] === '"') {
      const end = stringEnd(text, i)
      out += text.slice(i, end)
      i = end - 1
    } else out += text[i]
  }
  return out.replace(/,(\s*[\]}])/g, '$1')
}
// the index just past a JSON string that starts at i
const stringEnd = (text: string, i: number) => {
  let j = i + 1
  while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1
  if (j >= text.length) throw new SyntaxError('Unterminated string')
  return j + 1
}
// tsconfig.json's own fields, or undefined for a file that doesn't parse
const parseJsonc = (text: string) => {
  try {
    return JSON.parse(plainJson(text)) as { include?: unknown } | undefined
  } catch {
    return undefined
  }
}

// the top-level "include" array in tsconfig.json's own text: where its last entry ends, whether a comma follows it,
// and where the array closes. undefined when the file has none of its own
const includeArray = (text: string) => {
  let depth = 0
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!
    const comment = commentEnd(text, i)
    if (comment !== undefined) i = comment
    else if (char === '{' || char === '[') depth += 1
    else if (char === '}' || char === ']') depth -= 1
    else if (char === '"') {
      const end = stringEnd(text, i)
      const key = text.slice(i, end)
      i = end - 1
      const open = /^\s*:\s*\[/.exec(text.slice(end))
      if (depth !== 1 || key !== '"include"' || !open) continue
      // inside the array: entries are strings, maybe with comments and a trailing comma between them
      let at = end + open[0].length
      let last: number | undefined
      let comma = false
      for (; at < text.length && text[at] !== ']'; at += 1) {
        const inner = commentEnd(text, at)
        if (inner !== undefined) at = inner
        else if (text[at] === '"') {
          at = stringEnd(text, at) - 1
          last = at + 1
          comma = false
        } else if (text[at] === ',') comma = true
        else if (!/\s/.test(text[at]!)) return undefined
      }
      return { start: end + open[0].length, last, comma, close: at }
    }
  }
  return undefined
}

// tsc skips a folder whose name starts with a dot unless include names it, so with next's default tsconfig the check
// of each markdown.ts against its route only runs once include names .affordances/. md() never edits tsconfig.json: it
// says the line, once per process. `affordances-md init` adds it, changing only the include array and keeping the
// file's comments and formatting
const hasGenerated = (include: unknown) =>
  Array.isArray(include) &&
  include.some((entry) => typeof entry === 'string' && entry.startsWith('.affordances/'))
// false for a file that doesn't parse
export const includesGenerated = (text: string) => hasGenerated(parseJsonc(text)?.include)
// tsconfig.json with .affordances/ added to its include, kept when it's there already, or why that can't be done safely
// (the file doesn't parse, include is inherited through extends or missing, or the edit wouldn't read back as just
// that entry added)
export const withGenerated = (
  text: string,
): { text: string } | { kept: true } | { why: string } => {
  const before = parseJsonc(text)
  if (!before) return { why: "couldn't be read" }
  if (hasGenerated(before.include)) return { kept: true }
  if (!Array.isArray(before.include))
    return { why: 'has no "include" of its own to add .affordances/ to' }
  const array = includeArray(text)
  if (!array) return { why: 'has an "include" that can\'t be edited safely' }
  const entry = JSON.stringify(GENERATED)
  let edited: string
  if (array.last === undefined)
    edited = `${text.slice(0, array.start)}${entry}${text.slice(array.start)}`
  else if (!text.slice(array.start, array.close).includes('\n'))
    edited = `${text.slice(0, array.last)}, ${entry}${text.slice(array.last)}`
  else {
    // one entry per line: a line of its own, indented as the first entry is, after the last one and its comment
    const indent = /\n([ \t]*)\S/.exec(text.slice(array.start - 1, array.close))?.[1] ?? '  '
    const lineEnd = text.indexOf('\n', array.last)
    const end = lineEnd < 0 || lineEnd > array.close ? array.close : lineEnd
    const after = text.slice(array.last, end)
    const comma = array.comma ? '' : ','
    edited = `${text.slice(0, array.last)}${comma}${after}\n${indent}${entry}${array.comma ? ',' : ''}${text.slice(end)}`
  }
  const expected = { ...before, include: [...before.include, GENERATED] }
  if (JSON.stringify(parseJsonc(edited)) !== JSON.stringify(expected))
    return { why: 'has an "include" that can\'t be edited safely' }
  return { text: edited }
}
// said once per tsconfig.json per process, in production too
const sayInclude = (tsconfig: string) => {
  const fs = process.getBuiltinModule?.('node:fs')
  if (!fs?.existsSync(tsconfig)) return
  // one md() can't read is said as one without the line, as is one that doesn't parse
  let text = ''
  try {
    text = fs.readFileSync(tsconfig, 'utf8')
  } catch {}
  if (includesGenerated(text)) return
  once(
    `include ${tsconfig}`,
    `[affordances-md] To have tsc check each markdown.ts against its route, add "${GENERATED}" to "include" in tsconfig.json, or run \`affordances-md init\`, which adds it. md() doesn't edit tsconfig.json.`,
    { production: true },
  )
}

// the routes md() found. spelled out: next inlines process.env.NAME, never process.env[name]
export const builtPages = (): string[] => strings(process.env.AFFORDANCES_MD_ROUTES)

// the route handlers md() found outside api/, through next's env as the pages are
export const HANDLERS_ENV = 'AFFORDANCES_MD_HANDLERS'
export const builtHandlers = (): string[] => strings(process.env.AFFORDANCES_MD_HANDLERS)
// public/'s files md() found, through next's env as the pages are
export const builtPublic = (): string[] => strings(process.env.AFFORDANCES_MD_PUBLIC)
// md({ literalMd }): routes whose own urls may end in .md, passed to the handlers the same way
export const LITERAL_ENV = 'AFFORDANCES_MD_LITERAL'

export const builtLiteral = (): string[] => strings(process.env.AFFORDANCES_MD_LITERAL)

// md({ exclude }): sources whose pages md leaves alone, passed to the handlers the same way
export const EXCLUDE_ENV = 'AFFORDANCES_MD_EXCLUDE'
export const builtExclude = (): string[] => strings(process.env.AFFORDANCES_MD_EXCLUDE)

// md({ aliases }): public url shapes and the app/ routes they render, passed to the handlers the same way
export const ALIASES_ENV = 'AFFORDANCES_MD_ALIASES'

// spelled out: next inlines process.env.NAME, never process.env[name]
export const builtAliases = (): [source: string, destination: string][] =>
  list(
    process.env.AFFORDANCES_MD_ALIASES,
    (pair): pair is [string, string] =>
      Array.isArray(pair) && pair.length === 2 && pair.every(isString),
  )

// the build's routes as md/server reads them, from what md() passed through next's env: one object per value of that
// env, so what md/server compiles from it is kept. spelled out: next inlines process.env.NAME, never process.env[name]
const routesFrom = perEnv((): MdRoutes => ({
  pages: builtPages(),
  handlers: builtHandlers(),
  public: builtPublic(),
  literal: builtLiteral(),
  aliases: builtAliases(),
  exclude: builtExclude(),
}))
export const builtRoutes = () =>
  routesFrom(
    `${process.env.AFFORDANCES_MD_ROUTES}\0${process.env.AFFORDANCES_MD_HANDLERS}\0${process.env.AFFORDANCES_MD_PUBLIC}\0${process.env.AFFORDANCES_MD_LITERAL}\0${process.env.AFFORDANCES_MD_ALIASES}\0${process.env.AFFORDANCES_MD_EXCLUDE}`,
  )
