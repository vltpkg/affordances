// @affordances/core/codegen: a route's state and actions files read into a manifest entry, and the manifest module
// written from those entries. each framework's adapter finds the files by its own conventions and writes the module
// where its bundler resolves it
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parseSync } from 'oxc-parser'

export type RouteEntry = {
  route: string
  // paths relative to the project root, without extension
  state?: string
  actions?: { file: string; exports: { local: string; name: string }[] }
}

export class CodegenError extends Error {
  override name = 'AffordancesCodegenError'
}

type Node = { type: string; [key: string]: unknown }

// export const x = defineAction({ name: 'x', … }): the action's name has to be a literal so the manifest is static. a
// framework whose server code needs a directive (next's 'use server') says which, and a file without it is an error
export const parseActions = (file: string, source: string, directive?: string) => {
  const { program, errors } = parseSync(file, source)
  if (errors.length) throw new CodegenError(`${file}: ${errors[0]!.message}`)
  const body = program.body as unknown as Node[]
  if (
    directive &&
    !body.some((node) => node.type === 'ExpressionStatement' && node.directive === directive)
  )
    throw new CodegenError(`${file}: actions files must start with '${directive}'`)

  const found: { local: string; name: string }[] = []
  for (const node of body) {
    if (node.type !== 'ExportNamedDeclaration') continue
    const declaration = node.declaration as Node | null
    if (declaration?.type !== 'VariableDeclaration') continue
    for (const declarator of declaration.declarations as Node[]) {
      const init = declarator.init as Node | null
      if (init?.type !== 'CallExpression') continue
      const callee = init.callee as Node
      const callName = callee.type === 'Identifier' ? callee.name : (callee.property as Node)?.name
      if (callName !== 'defineAction') continue
      const local = (declarator.id as Node).name as string
      const config = (init.arguments as Node[])[0]
      const nameProp =
        config?.type === 'ObjectExpression'
          ? (config.properties as Node[]).find(
              (p) => p.type === 'Property' && (p.key as Node).name === 'name',
            )
          : undefined
      const value = nameProp?.value as Node | undefined
      if (value?.type !== 'Literal' || typeof value.value !== 'string')
        throw new CodegenError(`${file}: ${local} needs a string literal \`name\``)
      found.push({ local, name: value.value })
    }
  }
  return found
}

// a route's entry from its state and actions files (absolute paths), either or both: the state file must export
// default defineState(…), and no two actions on the route share a name
export const routeEntry = (
  root: string,
  route: string,
  { state, actions }: { state?: string; actions?: string },
  { directive }: { directive?: string } = {},
): RouteEntry => {
  const relative = (file: string) => path.relative(root, file).replace(/\.[jt]sx?$/, '')
  const entry: RouteEntry = { route }
  if (state) {
    const { program } = parseSync(state, readFileSync(state, 'utf8'))
    if (!program.body.some((node) => node.type === 'ExportDefaultDeclaration'))
      throw new CodegenError(`${state}: state files must \`export default defineState(…)\``)
    entry.state = relative(state)
  }
  if (actions) {
    const exports = parseActions(actions, readFileSync(actions, 'utf8'), directive)
    const seen = new Set<string>()
    for (const { name } of exports) {
      if (seen.has(name))
        throw new CodegenError(`${actions}: two actions are named ${name} on ${entry.route}`)
      seen.add(name)
    }
    entry.actions = { file: relative(actions), exports }
  }
  return entry
}

export type ManifestModule = {
  // the site's name in /.well-known/affordances.json
  name?: string
  // where the files came from, for the header: app/**/{actions,state}.ts
  source: string
  // the package the generated module names: @affordances/next, or the adapter's own
  generator: string
  // the module the Manifest type comes from
  types: string
  // how the module reaches the project root's files, from where it's written
  importBase?: string
}

export const render = (
  entries: RouteEntry[],
  { name, source, generator, types, importBase = '../' }: ManifestModule,
) => {
  const imports: string[] = []
  const routes = entries.map((entry, i) => {
    const parts: string[] = []
    if (entry.state) {
      imports.push(`import state${i} from '${importBase}${entry.state}'`)
      parts.push(`state: state${i}`)
    }
    const names = entry.actions?.exports.map((e) => e.local) ?? []
    if (names.length)
      imports.push(`import { ${names.join(', ')} } from '${importBase}${entry.actions!.file}'`)
    parts.push(`actions: [${names.join(', ')}]`)
    return `    ${JSON.stringify(entry.route)}: { ${parts.join(', ')} },`
  })
  return `// generated by ${generator} from ${source}; don't edit
import type { Manifest } from '${types}'
${imports.join('\n')}

export const manifest = {${name ? `\n  name: ${JSON.stringify(name)},` : ''}
  routes: {
${routes.join('\n')}
  },
} satisfies Manifest
`
}
