// the url patterns the rules, the handler and md() share: route segments, next's source syntax (a copy of
// path-to-regexp 6), public/'s entries and md({ aliases })'s checks. no node:fs and no env, so any adapter's
// runtime can load it

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// public/'s entries as one regex source over a pathname without its leading /: hasTwin tests it, and the Link rules'
// lookahead is it, so a public file never gets a Link to a twin it doesn't have
export const publicPattern = (entries: string[]) =>
  entries
    .map((entry) => {
      const star = entry.indexOf('*')
      if (star < 0) return escaped(entry.slice(1))
      const kinds = entry
        .slice(star + 1)
        .split('|')
        .map((kind) => (kind ? `[^/]*${escaped(kind)}` : '[^/.]+'))
      return `${escaped(entry.slice(1, star))}(?:[^/]+/)*(?:${kinds.join('|')})`
    })
    .join('|')

// a warning said once per what it's about (a route and the thing wrong with it) per process, never on every request a
// page gets or each rebuild of next dev: in development only, unless production says it too, or only production does
const told = new Set<string>()
export const once = (
  about: string,
  message: string,
  {
    production = false,
    level = 'warn',
  }: { production?: boolean | 'only'; level?: 'warn' | 'error' } = {},
) => {
  const inProduction = process.env.NODE_ENV === 'production'
  if ((inProduction ? !production : production === 'only') || told.has(about)) return
  told.add(about)
  console[level](message)
}

// a list md() passed through next's env, or none when it didn't run (withMd left out, or a test), keeping only the
// items guard accepts
export const list = <T>(raw: string | undefined, guard: (item: unknown) => item is T): T[] => {
  try {
    const items: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(items) ? items.filter(guard) : []
  } catch {
    return []
  }
}
export const isString = (item: unknown): item is string => typeof item === 'string'
export const strings = (raw: string | undefined) => list(raw, isString)

// path-to-regexp names are word characters: [product-id] → :productid
const param = (name: string) => name.replace(/\W/g, '')

// /products/[slug] → /products/:slug, the path-to-regexp form next's headers() matches
// a folder name is matched as itself: path-to-regexp's own characters in it (x(.*), p:id, star*) are escaped
export const toSource = (route: string) =>
  route
    .split('/')
    .map((segment) => {
      const { kind, name } = routeSegment(segment)
      if (kind === 'static') return segment.replace(/[\\:()*+?{}]/g, '\\$&')
      return `:${param(name)}${kind === 'any' ? '*' : kind === 'some' ? '+' : ''}`
    })
    .join('/')

const escape = (value: string) => value.replace(/[.+*?=^!:${}()[\]|/\\]/g, '\\$&')

// a deliberate copy of path-to-regexp 6, the version next compiles into next/dist/compiled: next is an optional peer
// of this package, and that path is internal to next, free to move in any release. next.test.ts compares it against
// next's own matcher, so drift shows up as a failing test
type Token =
  | { type: 'char' | 'escaped' | 'name' | 'pattern' | 'modifier' | 'open' | 'close'; value: string }
  | { type: 'end'; value: '' }

// path-to-regexp 6's lexer, the version next compiles: :name, (pattern), {groups}, ? * + and \escapes
const lex = (source: string): Token[] => {
  const tokens: Token[] = []
  for (let i = 0; i < source.length;) {
    const char = source[i]!
    if ('*+?'.includes(char)) tokens.push({ type: 'modifier', value: source[i++]! })
    else if (char === '\\') tokens.push({ type: 'escaped', value: source[(i += 2) - 1]! })
    else if (char === '{') tokens.push({ type: 'open', value: source[i++]! })
    else if (char === '}') tokens.push({ type: 'close', value: source[i++]! })
    else if (char === ':') {
      const name = /^\w+/.exec(source.slice(i + 1))?.[0]
      if (!name) throw new TypeError(`Missing parameter name at ${i} in ${source}`)
      tokens.push({ type: 'name', value: name })
      i += name.length + 1
    } else if (char === '(') {
      let depth = 1
      let pattern = ''
      let j = i + 1
      if (source[j] === '?')
        throw new TypeError(`Pattern cannot start with "?" at ${j} in ${source}`)
      for (; j < source.length; j += 1) {
        if (source[j] === '\\') {
          pattern += source[j]! + source[++j]!
          continue
        }
        if (source[j] === ')' && --depth === 0) break
        if (source[j] === '(') {
          depth += 1
          if (source[j + 1] !== '?')
            throw new TypeError(`Capturing groups are not allowed at ${j} in ${source}`)
        }
        pattern += source[j]
      }
      if (depth) throw new TypeError(`Unbalanced pattern at ${i} in ${source}`)
      if (!pattern) throw new TypeError(`Missing pattern at ${i} in ${source}`)
      tokens.push({ type: 'pattern', value: pattern })
      i = j + 1
    } else tokens.push({ type: 'char', value: source[i++]! })
  }
  tokens.push({ type: 'end', value: '' })
  return tokens
}

type Param = {
  name: string
  prefix: string
  suffix: string
  pattern: string
  modifier: string
  // written with its own (pattern), and inside a {group}: what a source needs to be written back
  custom: boolean
  group: boolean
}
type Part = string | Param

// path-to-regexp 6's parse, with next's delimiter '/'
const parse = (source: string): Part[] => {
  const tokens = lex(source)
  const parts: Part[] = []
  // path-to-regexp numbers the unnamed params, (pattern) and {groups}, from 0
  let unnamed = 0
  let at = 0
  let path = ''
  const take = (type: Token['type']) =>
    tokens[at]?.type === type ? tokens[at++]!.value : undefined
  const must = (type: Token['type']) => {
    const value = take(type)
    if (value === undefined)
      throw new TypeError(`Unexpected ${tokens[at]?.type} in ${source}, expected ${type}`)
    return value
  }
  const text = () => {
    let value = ''
    for (
      let next = take('char') ?? take('escaped');
      next !== undefined;
      next = take('char') ?? take('escaped')
    )
      value += next
    return value
  }
  // a param's default pattern: anything but a slash, and not running into the text before it
  const safe = (prefix: string) => {
    const last = parts.at(-1)
    const before = prefix || (typeof last === 'string' ? last : '')
    if (last && typeof last !== 'string' && !before)
      throw new TypeError(`Must have text between two parameters in ${source}`)
    return !before || before.includes('/') ? '[^\\/]+?' : `(?:(?!${escape(before)})[^\\/])+?`
  }
  while (at < tokens.length) {
    const char = take('char')
    const name = take('name')
    const pattern = take('pattern')
    if (name !== undefined || pattern !== undefined) {
      let prefix = char ?? ''
      if (!'./'.includes(prefix) || !prefix) {
        path += prefix
        prefix = ''
      }
      if (path) parts.push(path)
      path = ''
      parts.push({
        name: name ?? String(unnamed++),
        prefix,
        suffix: '',
        pattern: pattern ?? safe(prefix),
        modifier: take('modifier') ?? '',
        custom: pattern !== undefined,
        group: false,
      })
      continue
    }
    const value = char ?? take('escaped')
    if (value !== undefined) {
      path += value
      continue
    }
    if (path) parts.push(path)
    path = ''
    if (take('open') !== undefined) {
      const prefix = text()
      const named = take('name') ?? ''
      const own = take('pattern') ?? ''
      const suffix = text()
      must('close')
      parts.push({
        // as path-to-regexp numbers them: only a param that captures, so a {group} of plain text takes no number
        name: named || (own ? String(unnamed++) : ''),
        prefix,
        suffix,
        pattern: named && !own ? safe(prefix) : own,
        modifier: take('modifier') ?? '',
        custom: Boolean(own),
        group: true,
      })
      continue
    }
    must('end')
  }
  return parts
}

// a next source as a regex over a pathname, as next's own matcher builds it (path-to-regexp 6, case-insensitive).
// throws on a source next would reject too
export const sourceRegex = (source: string, flags = 'i') => {
  const body = parse(source)
    .map((part) => {
      if (typeof part === 'string') return escape(part)
      const { pattern, modifier } = part
      const prefix = escape(part.prefix)
      const suffix = escape(part.suffix)
      if (!pattern) return `(?:${prefix}${suffix})${modifier}`
      if (!prefix && !suffix) {
        if (modifier === '*' || modifier === '+')
          throw new TypeError(`Can not repeat a parameter without a prefix and suffix in ${source}`)
        return `(${pattern})${modifier}`
      }
      if (modifier === '*' || modifier === '+')
        return `(?:${prefix}((?:${pattern})(?:${suffix}${prefix}(?:${pattern}))*)${suffix})${modifier === '*' ? '?' : ''}`
      return `(?:${prefix}(${pattern})${suffix})${modifier}`
    })
    .join('')
  return new RegExp(`^${body}$`, flags)
}

// a source's params in the order sourceRegex captures them: a {group} without a pattern captures nothing
export const sourceParams = (source: string) =>
  parse(source).flatMap((part) => (typeof part === 'string' || !part.pattern ? [] : [part.name]))

// a destination as a function that fills in its params, as next fills a rewrite's: a missing optional one leaves out
// its prefix. parsed once, since it runs for every twin link
export const compileDestination = (destination: string) => {
  const parts = parse(destination)
  return (params: Record<string, string | undefined>) =>
    parts
      .map((part) => {
        if (typeof part === 'string') return part
        const value = params[part.name]
        return value === undefined ? '' : `${part.prefix}${value}${part.suffix}`
      })
      .join('')
}

// a source written back from its parts: its text escaped again, and each param with the pattern it was given
const escapeText = (text: string) => text.replace(/[\\:()*+?{}]/g, '\\$&')
const writeSource = (parts: Part[]) =>
  parts
    .map((part) => {
      if (typeof part === 'string') return escapeText(part)
      const written = `${part.name && !/^\d+$/.test(part.name) ? `:${part.name}` : ''}${part.custom ? `(${part.pattern})` : ''}`
      return part.group
        ? `{${escapeText(part.prefix)}${written}${escapeText(part.suffix)}}${part.modifier}`
        : `${escapeText(part.prefix)}${written}${part.modifier}`
    })
    .join('')

// the Link rules a source needs, each a source and its value's template. next fills a header value only with the
// params a url has, so an absent optional param would stay a literal :name: each optional param gets a rule where
// it's there (required) and one where it isn't. a repeated param is filled only as :name+, which the template keeps.
// undefined for a source next can't fill a value from at all: an unnamed param, which next leaves out of a header's
// params, or more optional params than are worth a rule each
export const linkSources = (source: string): { source: string; template: string }[] | undefined => {
  const parts = parse(source)
  const params = parts.filter((part): part is Param => typeof part !== 'string')
  if (params.some((part) => part.pattern && /^\d+$/.test(part.name))) return undefined
  const optional = params.filter((part) => part.modifier === '?' || part.modifier === '*')
  if (optional.length > 3) return undefined
  return Array.from({ length: 2 ** optional.length }, (_, mask) => {
    const chosen = parts.flatMap((part): Part[] => {
      if (typeof part === 'string') return [part]
      const at = optional.indexOf(part)
      if (at < 0) return [part]
      if (!(mask & (1 << at))) return []
      // a {group} of plain text is just its text when it's there
      if (!part.pattern) return [`${part.prefix}${part.suffix}`]
      return [{ ...part, modifier: part.modifier === '*' ? '+' : '' }]
    })
    const template = chosen
      .map((part) =>
        typeof part === 'string'
          ? part
          : `${part.prefix}:${part.name}${part.modifier}${part.suffix}`,
      )
      .join('')
    return { source: writeSource(chosen) || '/', template: template || '/' }
  })
}

// a segment as how many of the other side's it can stand for, and its text when that's fixed
type Fit = { min: number; max: number; text?: string }
const ONE: Fit = { min: 1, max: 1 }
// a folder name as a route segment: [x] one of any value, [...x] one or more, [[...x]] none or more, else itself
export const routeSegment = (
  segment: string,
): { kind: 'static' | 'one' | 'some' | 'any'; name: string } => {
  const [, dots, name] = /^\[(\[\.\.\.|\.\.\.)?([^\]]+)\]?\]$/.exec(segment) ?? []
  if (name === undefined || (dots === '[...') !== segment.endsWith(']]'))
    return { kind: 'static', name: segment }
  return { kind: dots === '[...' ? 'any' : dots ? 'some' : 'one', name }
}
const routeFits = (route: string) =>
  route
    .split('/')
    .filter(Boolean)
    .map((segment): Fit => {
      const { kind, name } = routeSegment(segment)
      return kind === 'static'
        ? { ...ONE, text: name }
        : kind === 'one'
          ? ONE
          : { min: kind === 'some' ? 1 : 0, max: Infinity }
    })
// a destination's segments from its own parse, so / and a trailing slash read as they do for a route: a param that's
// a whole segment stands for as many as its modifier says (:x* any, :x+ one or more, :x? none or one), one in a
// segment with text stands for that one segment, and text alone is itself
const destinationFits = (destination: string) => {
  const segments: Part[][] = [[]]
  for (const part of parse(destination)) {
    if (typeof part === 'string') {
      part.split('/').forEach((piece, i) => {
        if (i) segments.push([])
        if (piece) segments.at(-1)!.push(piece)
      })
      continue
    }
    if (part.prefix === '/' || (part.group && part.prefix.startsWith('/'))) segments.push([])
    segments.at(-1)!.push(part)
  }
  return segments
    .filter((segment) => segment.length)
    .map((segment): Fit => {
      const [only] = segment
      if (segment.length === 1 && typeof only !== 'string') {
        // a {group} of plain text, there or not
        if (!only!.pattern)
          return {
            min: only!.modifier ? 0 : 1,
            max: 1,
            text: (only!.prefix + only!.suffix).replace(/^\//, ''),
          }
        const many = only!.modifier === '+' || only!.modifier === '*'
        return {
          min: only!.modifier === '?' || only!.modifier === '*' ? 0 : 1,
          max: many ? Infinity : 1,
        }
      }
      return segment.every((piece) => typeof piece === 'string')
        ? { ...ONE, text: segment.join('') }
        : ONE
    })
}

// whether some value of a destination's params is a url the route answers. lenient on purpose: /x/:tab can render
// app/x/versions, so it only rules out a destination no value could fit (a typo, a missing or extra segment). a
// segment that stands for a run, on either side, takes as many of the other side's as it can
const fits = (dest: Fit[], route: Fit[]): boolean => {
  if (!dest.length || !route.length)
    return [...dest, ...route].every((segment) => segment.min === 0)
  const [d, ...dRest] = dest as [Fit, ...Fit[]]
  const [r, ...rRest] = route as [Fit, ...Fit[]]
  const run = (segment: Fit, rest: Fit[], other: Fit[], next: (n: number) => boolean) => {
    for (let n = segment.min; n <= Math.min(segment.max, other.length); n += 1)
      if (next(n)) return true
    return false
  }
  if (r.min !== 1 || r.max !== 1) return run(r, rRest, dest, (n) => fits(dest.slice(n), rRest))
  if (d.min !== 1 || d.max !== 1) return run(d, dRest, route, (n) => fits(dRest, route.slice(n)))
  return (d.text === undefined || r.text === undefined || d.text === r.text) && fits(dRest, rRest)
}

// md({ aliases }) checked when the config loads, so a mistake fails next dev and next build, not a request
export const checkAliases = (aliases: Record<string, string>, pages: string[]) => {
  let unchecked = false
  for (const [source, destination] of Object.entries(aliases)) {
    const alias = `md({ aliases }): '${source}': '${destination}'`
    const fail = (why: string) => {
      throw new TypeError(`[affordances-md] ${alias} ${why}`)
    }
    if (!source.startsWith('/'))
      fail("has a source that isn't a path. Start it with /, as in a rewrite's source.")
    // a ? that makes a param optional is fine; any other starts a query, which an alias has no use for
    const optionalMarks = /(:\w+(?:\([^)]*\))?|\})\?(?=\/|$)/g
    if (!/^\/(?!\/)/.test(destination) || /[?#]/.test(destination.replace(optionalMarks, '$1')))
      fail(
        "has a destination that isn't a path on this site. An alias names the app/ route a public url renders, as a path with the source's params: '/package/@:scope/:name': '/package/@:scope%2F:name'.",
      )
    try {
      sourceRegex(source)
      sourceRegex(destination)
    } catch (error) {
      fail(`isn't valid Next rewrite syntax: ${(error as Error).message}`)
    }
    const known = new Set(sourceParams(source))
    const unknown = sourceParams(destination).filter((name) => !known.has(name))
    if (unknown.length)
      fail(
        `uses ${unknown.map((name) => `:${name}`).join(', ')} in its destination, which the source doesn't have. Name each param in the source, the way a rewrite does.`,
      )
    // without app/ (a wrong root, or a node without process.getBuiltinModule) there's nothing to check against,
    // which scanApp has said already: the alias is used as it is
    if (!pages.length) {
      unchecked = true
      continue
    }
    const dest = destinationFits(destination)
    if (!pages.some((route) => fits(dest, routeFits(route)))) {
      // the pages that share the most leading segments with it, as a pointer to what was meant
      const shared = (route: string) => {
        const segments = routeFits(route)
        let n = 0
        while (n < dest.length && segments[n] && fits([dest[n]!], [segments[n]!])) n += 1
        return n
      }
      const best = Math.max(0, ...pages.map(shared))
      const near = pages.filter((route) => best && shared(route) === best).slice(0, 3)
      fail(
        `renders no page in app/: no page.tsx answers ${destination}.${near.length ? ` The nearest page${near.length > 1 ? 's are' : ' is'} ${near.map((route) => `app${route === '/' ? '' : route}/page.tsx`).join(', ')}.` : ''} The destination is the url your proxy.ts or rewrites send the source to, with a param where the route has a [segment]: '/package/@:scope/:name': '/package/@:scope%2F:name' for app/package/[pkg]/page.tsx.`,
      )
    }
  }
  if (unchecked)
    console.warn(
      "[affordances-md] md({ aliases }) can't check that each alias renders a page, since it found no pages in app/, so they're used as they are.",
    )
}

// a value built once per key: next's adapter passes each process.env.NAME spelled out, since next inlines that, never
// process.env[name]
export const perEnv = <T, A extends unknown[] = []>(build: (...args: A) => T) => {
  let cache: { key: string | undefined; value: T } | undefined
  return (key: string | undefined, ...args: A) => {
    if (!cache || cache.key !== key) cache = { key, value: build(...args) }
    return cache.value
  }
}
