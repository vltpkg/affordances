---
'@affordances/md': patch
---

`next build --webpack` no longer fails with `Assigning to rvalue` on an app that uses `withMd` (or `md()`). The Markdown route imports from `@affordances/md/next`, so webpack's `DefinePlugin` also rewrote the line in `withMd` that sets the adopt token, and that assignment to an inlined value didn't compile. The token is now set by computed key. It works as before: new on each build, the same in every process of that build. Turbopack builds are unchanged, and the route file `affordances-md init` wrote needs no change.
