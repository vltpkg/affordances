import { spawnSync } from 'node:child_process'
import { apps } from './apps.ts'

// every example's suite, one after another: each starts its own server on its own port and stops it after
const failed: string[] = []
for (const name of Object.keys(apps)) {
  console.log(`\n== ${name}`)
  const { status } = spawnSync('playwright', ['test'], {
    stdio: 'inherit',
    env: { ...process.env, E2E_APP: name },
  })
  if (status !== 0) failed.push(name)
}
if (failed.length) {
  console.error(`\nfailed: ${failed.join(', ')}`)
  process.exit(1)
}
