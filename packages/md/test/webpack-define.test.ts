import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { type Config, md } from '../src/next/index.ts'

// next build --webpack inlines every config.env key with DefinePlugin, in every chunk that has the code, so a route
// that imports from @affordances/md/next carries withMd's config-time code through it too. a write to one of those
// keys becomes `"<value>" = ...`, which webpack refuses: 0.5.1's adopt token failed every webpack build that way
const require = createRequire(import.meta.url)
// next's own copy, the one next build --webpack runs; it ships no types, so only what this test uses
type Stats = { toJson(options: object): { errors?: { message: string; moduleName?: string }[] } }
type Webpack = ((options: object, done: (error: Error | null, stats?: Stats) => void) => void) & {
  DefinePlugin: new (definitions: Record<string, string>) => object
}
const { webpack } = require('next/dist/compiled/webpack/bundle5')() as { webpack: Webpack }
const src = new URL('../src/', import.meta.url)

test("no source of md's writes a process.env name webpack's DefinePlugin inlines", async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md-define-'))
  // md() below keeps the token it makes in the env, as next build's process does
  const token = process.env.AFFORDANCES_MD_ADOPT
  try {
    const sources = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
      (file) => file.endsWith('.ts') && !file.endsWith('.d.ts'),
    )
    const names = new Set<string>()
    const entry: Record<string, string> = {}
    for (const file of sources) {
      const code = stripTypeScriptTypes(readFileSync(new URL(file, src), 'utf8'))
      for (const [, name] of code.matchAll(/process\.env\.(\w+)/g)) names.add(name!)
      const out = join(dir, file.replace(/\.ts$/, '.js'))
      mkdirSync(join(out, '..'), { recursive: true })
      writeFileSync(out, code)
      entry[file] = out
    }
    // every name the sources spell out, a superset of what next defines: each key md() returns in env is one
    const project = mkdtempSync(join(dir, 'app-'))
    const env = md({ root: project })({} as Config).env!
    expect([...names]).toEqual(expect.arrayContaining(Object.keys(env)))
    const definitions = Object.fromEntries(
      [...names].map((name) => [`process.env.${name}`, '"defined"']),
    )
    const files = new Set(Object.values(entry))
    const stats = await new Promise<Stats>((resolve, reject) =>
      webpack(
        {
          mode: 'production',
          target: 'node',
          context: dir,
          entry,
          devtool: false,
          optimization: { minimize: false },
          output: { path: join(dir, 'out') },
          // each source alone: its imports stay requests
          externals: [
            (
              { request }: { request?: string },
              callback: (error?: Error, result?: string) => void,
            ) => (files.has(request!) ? callback() : callback(undefined, `commonjs ${request}`)),
          ],
          plugins: [new webpack.DefinePlugin(definitions)],
        },
        (error, built) => (error ? reject(error) : resolve(built!)),
      ),
    )
    const errors = stats.toJson({ all: false, errors: true }).errors!
    expect(errors.map((error) => `${error.moduleName}: ${error.message.split('\n')[0]}`)).toEqual(
      [],
    )
  } finally {
    if (token === undefined) delete process.env.AFFORDANCES_MD_ADOPT
    else process.env.AFFORDANCES_MD_ADOPT = token
    rmSync(dir, { recursive: true, force: true })
  }
})
