#!/usr/bin/env bash
# The real-build check: a fresh Next app in the shape `affordances-md init` leaves (its route file, withMd(nextConfig)),
# with and without an mdProxy gate, built with `next build --webpack` and with Turbopack, served, and probed. Also
# checks that the adopt token is new on each build, inlined into the server code, read nowhere at run time, and absent
# from what's sent to browsers. Needs the registry, for the app's own install. Usage:
#   scripts/bundlers.sh [md tarball]     (default: npm pack of this package's dist, so build first)
# BUNDLERS_DIR keeps the apps there instead of a temp dir; PORT (3917) is where each build is served in turn.
set -uo pipefail

here=$(cd "$(dirname "$0")/.." && pwd)
work=${BUNDLERS_DIR:-$(mktemp -d "${TMPDIR:-/tmp}/md-bundlers-XXXXXX")}
port=${PORT:-3917}
mkdir -p "$work"
work=$(cd "$work" && pwd)
tarball=${1:-}
if [[ -z "$tarball" ]]; then
  tarball="$work/$(cd "$here" && npm pack --silent --pack-destination "$work")"
fi
tarball=$(cd "$(dirname "$tarball")" && pwd)/$(basename "$tarball")
failed=0
# each build's own token, so a repeat fails: new on each build is the token's guarantee
tokens=()
fail() { echo "FAIL $*"; failed=1; }
pass() { echo "ok   $*"; }

app() { # <dir> <gate: 0|1>
  local d=$1
  mkdir -p "$d/src/app/about" "$d/src/app/flagged" "$d/src/app/api/affordances/md/[[...path]]"
  cat >"$d/package.json" <<EOF
{ "name": "md-bundlers", "private": true, "type": "module",
  "dependencies": { "@affordances/md": "file:$tarball", "next": "16.4.6", "react": "19.2.6", "react-dom": "19.2.6" },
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
import { withMd } from '@affordances/md/next'

const nextConfig: NextConfig = {}

export default withMd(nextConfig)
EOF
  # init's route file, as it writes it
  printf "export { GET } from '@affordances/md/next'\n" >"$d/src/app/api/affordances/md/[[...path]]/route.ts"
  printf 'export default function Layout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>{children}</body>\n    </html>\n  )\n}\n' >"$d/src/app/layout.tsx"
  printf 'export default function Home() {\n  return <h1>Fixture home</h1>\n}\n' >"$d/src/app/page.tsx"
  printf 'export default function About() {\n  return <h1>About the fixture</h1>\n}\n' >"$d/src/app/about/page.tsx"
  printf 'export default function Flagged() {\n  return <h1>Flagged secret</h1>\n}\n' >"$d/src/app/flagged/page.tsx"
  printf 'export default function NotFound() {\n  return <h1>Not here</h1>\n}\n' >"$d/src/app/not-found.tsx"
  if [[ $2 == 1 ]]; then
    cat >"$d/src/proxy.ts" <<'EOF'
import type { NextRequest } from 'next/server'
import { mdProxy } from '@affordances/md/next/proxy'

export const proxy = (request: NextRequest) => {
  const md = mdProxy(request)
  // a flag gate: /flagged answers as the 404 page, with its status
  if (md.page.pathname === '/flagged') return md.rewrite(new URL('/404', request.url), { status: 404 })
  // a moved page, with the page's own status
  if (md.page.pathname === '/old') return md.rewrite(new URL('/about', request.url))
  return md.next()
}
EOF
  fi
  (cd "$d" && npm install --no-audit --no-fund >install.log 2>&1) || fail "$(basename "$d"): npm install (see $d/install.log)"
}

up() { curl -s -o /dev/null "http://127.0.0.1:$port/"; }

expect() { # <label> <path> <status> <text> [header]
  local body code
  body=$(mktemp)
  code=$(curl -s -o "$body" -w '%{http_code}' ${5:+-H "$5"} "http://127.0.0.1:$port$2")
  if [[ $code == "$3" ]] && grep -qF "$4" "$body"; then pass "$1 $2 ${5:+($5) }-> $code"
  else fail "$1 $2 ${5:+($5) }-> $code, wanted $3 with '$4': $(head -c 120 "$body" | tr '\n' ' ')"; fi
  rm -f "$body"
}

check() { # <dir> <label> <gate> <next build flag or ""> [preset token]
  local d=$1 l=$2 gate=$3 flag=$4 preset=${5:-}
  rm -rf "$d/.next"
  if ! (cd "$d" && if [[ -n $preset ]]; then AFFORDANCES_MD_ADOPT=$preset npx next build $flag
    else env -u AFFORDANCES_MD_ADOPT npx next build $flag; fi) >"$d/build-$l.log" 2>&1; then
    fail "$l: next build $flag (see $d/build-$l.log)"
    grep -m1 -A3 'Failed to compile' "$d/build-$l.log"
    return
  fi
  pass "$l: next build $flag"
  local token
  token=$(jq -r '.config.env.AFFORDANCES_MD_ADOPT // empty' "$d/.next/required-server-files.json")
  [[ -n $token ]] || { fail "$l: no adopt token in the build"; return; }
  if [[ -n $preset ]]; then
    [[ $token == "$preset" ]] && pass "$l: token is the preset one, $token" || fail "$l: token $token, not the preset $preset"
  elif [[ " ${tokens[*]} " == *" $token "* ]]; then
    fail "$l: token $token again, from an earlier build"
  else
    tokens+=("$token")
    pass "$l: token $token, new"
  fi
  # code only: a .map's sources hold md's source, comments included
  local inlined read client
  inlined=$(grep -rlF --include='*.js' "$token" "$d/.next/server" | wc -l)
  read=$(grep -rlF --include='*.js' 'process.env.AFFORDANCES_MD_ADOPT' "$d/.next/server" | wc -l)
  # what browsers get: next's static assets, and each prerendered page's html and payloads
  client=$( (grep -rlF "$token" "$d/.next/static"
    grep -rlF --include='*.html' --include='*.rsc' --include='*.body' --include='*.meta' "$token" "$d/.next/server") | wc -l)
  ((inlined >= 1 + gate)) && pass "$l: token inlined in $inlined server file(s)" || fail "$l: token in $inlined server file(s)"
  ((read == 0)) && pass "$l: token read at run time nowhere" || fail "$l: $read server file(s) read it at run time"
  ((client == 0)) && pass "$l: token in nothing sent to browsers" || fail "$l: token in $client file(s) sent to browsers"
  echo "     where it is: $(grep -rlF "$token" "$d/.next" | sed "s|$d/.next/||" | grep -v '\.map$' | tr '\n' ' ')"

  # a server still up from an earlier build would answer for this one
  if up; then fail "port $port is busy before $l"; return; fi
  (cd "$d" && env -u AFFORDANCES_MD_ADOPT setsid nohup npx next start -p "$port" >"$d/start-$l.log" 2>&1 &)
  for _ in $(seq 60); do up && break; sleep 0.5; done
  local pid
  pid=$(ss -ltnpH "sport = :$port" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
  [[ -n $pid && $(readlink "/proc/$pid/cwd") == "$d" ]] || { fail "$l: no server of its own on $port"; return; }
  expect "$l" /index.md 200 '# Fixture home'
  expect "$l" /about.md 200 '# About the fixture'
  expect "$l" /about 200 '# About the fixture' 'Accept: text/markdown'
  # a caller's adopt header is never this build's: refused, never taken for no gate
  expect "$l" /about.md 500 "gate couldn't be verified" 'x-affordances-md-adopt: forged;200;/about'
  expect "$l" /api/affordances/md/about 500 "gate couldn't be verified" 'x-affordances-md-adopt: forged;200;/about'
  if [[ $gate == 1 ]]; then
    # the gate's rewrite reaches the handler only with this build's token
    expect "$l" /flagged.md 404 '# Not here'
    expect "$l" /old.md 200 '# About the fixture'
  fi
  pkill -TERM -s "$(ps -o sid= -p "$pid" | tr -d ' ')"
  for _ in $(seq 20); do up || break; sleep 0.5; done
  up && fail "$l: server $pid still up"
}

echo "md: $tarball"
echo "     next 16.4.6, react 19.2.6: pinned by this script for its app, not from the repo's lockfile"
echo "in:  $work"
for variant in plain gate; do
  gate=0
  [[ $variant == gate ]] && gate=1
  app "$work/$variant" $gate
  check "$work/$variant" "$variant-webpack" $gate --webpack
  check "$work/$variant" "$variant-turbopack" $gate ''
done
# a token already in the environment is the one the build keeps
check "$work/gate" gate-webpack-preset 1 --webpack "preset-$(date +%s)"
((failed)) && { echo "md bundlers: FAILED"; exit 1; }
echo "md bundlers: ok"
