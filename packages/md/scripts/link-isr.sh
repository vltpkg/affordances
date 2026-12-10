#!/usr/bin/env bash
# The Link regrowth check: next 16.0 to 16.4 with cacheComponents adds another copy of each Link value next.config
# sets to a page that sends one of its own (a font preload) on every regeneration; 16.5.0 fixed it. A fresh app with
# withAffordances and md(), cacheComponents and next/font, built with the given next, served, and regenerated four
# times: every md and graph Link value must be there exactly once each time, and md()'s warning must be said exactly
# when that next is affected. Needs the registry, and the workspace built. Usage:
#   scripts/link-isr.sh [next version]     (default: the next this repo develops against)
# LINK_ISR_DIR keeps the app there instead of a temp dir; PORT (3918) is where it's served.
set -uo pipefail

here=$(cd "$(dirname "$0")/.." && pwd)
packages=$(cd "$here/.." && pwd)
version=${1:-$(jq -r '.devDependencies.next' "$here/package.json" | tr -d '^~')}
work=${LINK_ISR_DIR:-$(mktemp -d "${TMPDIR:-/tmp}/md-link-isr-XXXXXX")}
port=${PORT:-3918}
mkdir -p "$work"
work=$(cd "$work" && pwd)
failed=0
fail() { echo "FAIL $*"; failed=1; }
pass() { echo "ok   $*"; }

# the packages as they'd be published: vlt pack writes their workspace ranges as versions, which overrides points back
# at these tarballs
for pkg in md next core protocol; do
  (cd "$packages/$pkg" && vlt pack >/dev/null 2>&1 && mv ./*.tgz "$work/$pkg.tgz") || {
    echo "FAIL couldn't pack $pkg"
    exit 1
  }
done
d=$work/app
rm -rf "$d"
mkdir -p "$d/src/app/cart"
cat >"$d/package.json" <<EOF
{ "name": "md-link-isr", "private": true, "type": "module",
  "dependencies": { "next": "$version", "react": "19.2.6", "react-dom": "19.2.6",
    "@affordances/md": "file:$work/md.tgz", "@affordances/next": "file:$work/next.tgz",
    "@affordances/core": "file:$work/core.tgz", "@affordances/protocol": "file:$work/protocol.tgz" },
  "overrides": { "@affordances/core": "file:$work/core.tgz", "@affordances/protocol": "file:$work/protocol.tgz" },
  "devDependencies": { "typescript": "^5.9.0", "@types/react": "^19.2.0", "@types/node": "^24.0.0" } }
EOF
cat >"$d/tsconfig.json" <<'EOF'
{ "compilerOptions": { "target": "ES2022", "lib": ["dom", "dom.iterable", "esnext"], "skipLibCheck": true, "strict": true,
  "noEmit": true, "module": "esnext", "moduleResolution": "bundler", "isolatedModules": true, "jsx": "react-jsx",
  "plugins": [{ "name": "next" }] },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"], "exclude": ["node_modules"] }
EOF
cat >"$d/next.config.ts" <<'EOF'
import type { NextConfig } from 'next'
import { md } from '@affordances/md/next'
import { withAffordances } from '@affordances/next/config'

const nextConfig: NextConfig = { cacheComponents: true }

export default withAffordances(nextConfig, { name: 'Fixture', plugins: [md()] })
EOF
cat >"$d/src/app/layout.tsx" <<'EOF'
import localFont from 'next/font/local'

// next sends the font as a Link: rel=preload header of the page's own
const font = localFont({ src: './font.woff2' })

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.className}>
      <body>{children}</body>
    </html>
  )
}
EOF
for page in src/app/page.tsx src/app/cart/page.tsx; do
  cat >"$d/$page" <<'EOF'
import { cacheLife } from 'next/cache'

// regenerated three seconds after each render, and showing when it rendered
export default async function Page() {
  'use cache'
  cacheLife({ stale: 30, revalidate: 3, expire: 3600 })
  return <h1>Rendered {new Date().toISOString()}</h1>
}
EOF
done
printf "import { defineState } from '@affordances/next'\n\nexport default defineState(() => ({ items: [] }))\n" >"$d/src/app/cart/state.ts"
(cd "$d" && npm install --no-audit --no-fund >install.log 2>&1) || {
  echo "FAIL npm install (see $d/install.log)"
  exit 1
}
cp "$(find "$d/node_modules/next/dist" -name '*.woff2' | head -1)" "$d/src/app/font.woff2"
installed=$(node -p "require('$d/node_modules/next/package.json').version")
echo "next $installed, in $d"
echo "     pinned by this script, the version under test: its app is installed with npm, not from the repo's lockfile"

(cd "$d" && npx next build >build.log 2>&1) || {
  echo "FAIL next build (see $d/build.log)"
  exit 1
}
# md()'s warning, said exactly when this next grows the header
affected=$(node -e "const [a, b, c, p] = /^(\d+)\.(\d+)\.(\d+)(-.+)?/.exec(process.argv[1]).slice(1); console.log(+a === 16 && (+b < 5 || (+b === 5 && +c === 0 && p !== undefined)))" "$installed")
if grep -q 'another copy of each Link' "$d/build.log"; then said=true; else said=false; fi
[[ $said == "$affected" ]] && pass "next $installed: warning said=$said, affected=$affected" ||
  fail "next $installed: warning said=$said, affected=$affected"

if curl -s -o /dev/null "http://127.0.0.1:$port/"; then
  echo "FAIL port $port is busy"
  exit 1
fi
(cd "$d" && setsid nohup npx next start -p "$port" >start.log 2>&1 &)
for _ in $(seq 60); do curl -s -o /dev/null "http://127.0.0.1:$port/" && break; sleep 0.5; done
pid=$(ss -ltnpH "sport = :$port" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
[[ -n $pid && $(readlink "/proc/$pid/cwd") == "$d" ]] || {
  echo "FAIL no server of its own on $port"
  exit 1
}

# a page's Link values that aren't next's own preloads, one per line, and when the page rendered
sample() { # <path>
  local body
  body=$(mktemp)
  curl -s -D "$body.h" -o "$body" "http://127.0.0.1:$port$1"
  # the render's own time (react puts a <!-- --> between the text and it)
  rendered=$(grep -oE '20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z' "$body" | head -1)
  links=$(grep -i '^link:' "$body.h" | cut -d' ' -f2- | tr -d '\r' | tr ',' '\n' | sed 's/^ *//' |
    grep -v '^$' | grep -v 'rel=preload')
  rm -f "$body" "$body.h"
}
check() { # <path> <round> <expected value>...
  local p=$1 r=$2
  shift 2
  for value in "$@"; do
    local n
    n=$(printf '%s\n' "$links" | grep -cxF "$value")
    ((n == 1)) && pass "$p round $r: $value once" || fail "$p round $r: $value $n times"
  done
}
graph='<?affordances=1>; rel="affordances"'
for p in / /cart; do
  if [[ $p == / ]]; then expected=('</index.md>; rel="alternate"; type="text/markdown"')
  else expected=("$graph" '</cart.md>; rel="alternate"; type="text/markdown"'); fi
  sample "$p"
  check "$p" 0 "${expected[@]}"
  before=$rendered
  for r in 1 2 3 4; do
    # stale after three seconds: this request regenerates it, the next one gets the regenerated page
    sleep 4
    curl -s -o /dev/null "http://127.0.0.1:$port$p"
    sleep 2
    sample "$p"
    [[ $rendered != "$before" ]] && pass "$p round $r: regenerated" || fail "$p round $r: not regenerated"
    before=$rendered
    check "$p" "$r" "${expected[@]}"
  done
done

pkill -TERM -s "$(ps -o sid= -p "$pid" | tr -d ' ')"
for _ in $(seq 20); do curl -s -o /dev/null "http://127.0.0.1:$port/" || break; sleep 0.5; done
curl -s -o /dev/null "http://127.0.0.1:$port/" && fail "server $pid still up"
((failed)) && {
  echo "md link-isr: FAILED (next $installed)"
  exit 1
}
echo "md link-isr: ok (next $installed)"
