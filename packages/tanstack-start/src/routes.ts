// the app's routes as TanStack Router generated them (src/routeTree.gen.ts): each route file and its url, read off the
// tree's imports and update() calls, so the graph's routes are the router's own. build time only
import path from 'node:path'
import { parseSync } from 'oxc-parser'

type Node = { type: string; [key: string]: unknown }

// a route file, without its extension, and its full path in TanStack's syntax: /products/$slug
export type RouteFile = { file: string; fullPath: string }

// what an expression is past `as any` and parentheses, as the generator wraps update()'s options
const bare = (node: Node | undefined): Node | undefined =>
  node?.type === 'TSAsExpression' || node?.type === 'ParenthesizedExpression'
    ? bare(node.expression as Node)
    : node

const property = (object: Node, name: string) =>
  (object.properties as Node[]).find((p) => p.type === 'Property' && (p.key as Node).name === name)
    ?.value as Node | undefined

const literal = (node: Node | undefined) =>
  node?.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined

export const treeRoutes = (treeFile: string, source: string): RouteFile[] => {
  const { program } = parseSync(treeFile, source)
  const imports = new Map<string, string>()
  // const CartRoute = CartRouteImport.update({ id, path, getParentRoute: () => rootRouteImport })
  const updates = new Map<string, { local: string; path?: string; parent?: string }>()
  for (const node of program.body as unknown as Node[]) {
    if (node.type === 'ImportDeclaration' && !node.importKind?.toString().startsWith('type'))
      for (const specifier of node.specifiers as Node[])
        imports.set((specifier.local as Node).name as string, (node.source as Node).value as string)
    if (node.type !== 'VariableDeclaration') continue
    for (const declarator of node.declarations as Node[]) {
      const init = bare(declarator.init as Node)
      const callee = init?.type === 'CallExpression' ? (init.callee as Node) : undefined
      if (callee?.type !== 'MemberExpression' || (callee.property as Node).name !== 'update')
        continue
      const options = bare((init!.arguments as Node[])[0])
      if (options?.type !== 'ObjectExpression') continue
      const parent = bare(property(options, 'getParentRoute'))
      const body = parent?.type === 'ArrowFunctionExpression' ? (parent.body as Node) : undefined
      updates.set((declarator.id as Node).name as string, {
        local: (callee.object as Node).name as string,
        path: literal(property(options, 'path')),
        parent: body?.type === 'Identifier' ? (body.name as string) : undefined,
      })
    }
  }
  // a route's full path: its parents' paths and its own; a pathless layout adds none
  const full = (name: string | undefined, seen = new Set<string>()): string => {
    const route = name === undefined ? undefined : updates.get(name)
    if (!route || seen.has(name!)) return ''
    seen.add(name!)
    const parent = full(route.parent, seen)
    return route.path === undefined ? parent : `${parent}/${route.path}`.replace(/\/+/g, '/')
  }
  const dir = path.dirname(treeFile)
  return [...updates]
    .filter(([, { local }]) => imports.has(local))
    .map(([name, { local }]) => ({
      file: path.resolve(dir, imports.get(local)!).replace(/\.[jt]sx?$/, ''),
      fullPath: full(name).replace(/(.)\/$/, '$1') || '/',
    }))
}

// a path segment in next's syntax, which core's routes are written in, or each of the ways it can be there: an
// optional param ({-$lang}) is a route with it and one without. a param with text around it in its segment
// (post-{$id}) matches the whole segment, as [id] does
const segments = (segment: string): (string | undefined)[] => {
  // [.] and the like escape a character that would mean something else; the url has it as it is
  const plain = segment.replace(/\[([^\]]*)\]/g, '$1')
  if (plain === '$' || plain === '{$}') return ['[...splat]']
  const optional = /^\{-\$(\w+)\}$/.exec(plain)
  if (optional) return [`[${optional[1]}]`, undefined]
  const param = /^\$(\w+)$/.exec(plain) ?? /\{-?\$(\w+)\}/.exec(plain)
  return [param ? `[${param[1]}]` : plain]
}

// each route pattern a tanstack path stands for, in next's syntax: /products/$slug → /products/[slug]
export const patterns = (fullPath: string): string[] => {
  let routes = ['']
  for (const segment of fullPath.split('/').filter(Boolean)) {
    const ways = segments(segment)
    routes = routes.flatMap((route) =>
      ways.map((way) => (way === undefined ? route : `${route}/${way}`)),
    )
  }
  return [...new Set(routes.map((route) => route || '/'))]
}
