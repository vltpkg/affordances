import { expect, test } from 'vitest'
import { onOrigin } from '../src/path.ts'

const own = 'https://shop.example'

test('a path stays a path on its origin, whatever it starts with: //host, ///, /.//, a backslash, @host', () => {
  for (const [path, href] of [
    ['/cart.md?x=1', 'https://shop.example/cart.md?x=1'],
    ['//evil.example/cart.md', 'https://shop.example//evil.example/cart.md'],
    ['///evil.example/x', 'https://shop.example///evil.example/x'],
    ['//', 'https://shop.example//'],
    ['//?a', 'https://shop.example//?a'],
    ['/.//evil.example/x', 'https://shop.example//evil.example/x'],
    ['/\\evil.example/x', 'https://shop.example//evil.example/x'],
    ['\\\\evil.example/x', 'https://shop.example///evil.example/x'],
    ['@evil.example/x', 'https://shop.example/@evil.example/x'],
    ['evil.example/x', 'https://shop.example/evil.example/x'],
    ['/a/../..//evil.example', 'https://shop.example//evil.example'],
    ['/%2F%2Fevil.example', 'https://shop.example/%2F%2Fevil.example'],
  ] as const) {
    const url = onOrigin(own, path)
    expect([path, url.href, url.origin]).toEqual([path, href, own])
  }
  // an origin given with a path keeps only its origin
  expect(onOrigin('https://shop.example/base/', '/x').href).toBe('https://shop.example/x')
})

test('tab, LF and CR anywhere in the path, which the url parser strips, never move it off the origin', () => {
  const hosts = ['evil.example', 'evil.example:8080', '[::1]', '127.0.0.1']
  const breaks = ['\t', '\n', '\r', '\r\n']
  for (const host of hosts)
    for (const ws of breaks)
      for (const path of [
        `/${ws}/${host}/x`,
        `${ws}//${host}/x`,
        `/${ws}${ws}/${host}`,
        `//${ws}${host}`,
        `/.${ws}//${host}`,
        `\\${ws}\\${host}`,
      ])
        expect(onOrigin(own, path).origin).toBe(own)
})

test('a generated sweep of separators, dots and hosts: every result is on the origin', () => {
  const parts = [
    '/',
    '//',
    '\\',
    '.',
    '..',
    '%2e',
    '%2F',
    '%2f',
    '@',
    ':',
    '?',
    '#',
    '\t',
    '\n',
    'evil.example',
    'evil.test',
    'x',
  ]
  let count = 0
  for (const a of parts)
    for (const b of parts)
      for (const c of parts)
        for (const d of parts) {
          const url = onOrigin(own, a + b + c + d)
          expect(url.origin).toBe(own)
          count++
        }
  expect(count).toBe(parts.length ** 4)
})
