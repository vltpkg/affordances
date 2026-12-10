# @affordances/next

## 0.5.2

### Patch Changes

- @affordances/core@0.5.2
  - @affordances/protocol@0.5.2

## 0.5.1

### Patch Changes

- @affordances/core@0.5.1
  - @affordances/protocol@0.5.1

## 0.5.0

### Patch Changes

- c7c61b0: `withAffordances` sets `AFFORDANCES_INDEX` in the app's `env` to the site index's path (`INDEX_ENV` from `@affordances/next/config`), so a plugin reads it when a request comes in. `@affordances/md`'s `llms` handlers use it to find the index whether `withAffordances` or `withMd` wraps first.
- @affordances/core@0.5.0
  - @affordances/protocol@0.5.0

## 0.4.0

### Patch Changes

- @affordances/core@0.4.0
  - @affordances/protocol@0.4.0

## 0.3.0

### Patch Changes

- @affordances/core@0.3.0
  - @affordances/protocol@0.3.0

## 0.2.0

### Patch Changes

- @affordances/core@0.2.0
  - @affordances/protocol@0.2.0

## 0.1.0

### Minor Changes

- 3ec29dd: First release: protocol v0, defineAction/defineState and the handler, the Next.js adapter, WebMCP provider and dev overlay, the MCP bridge, lint rules, @affordances/md (any page as markdown at the same url), and the affordances CLI.

### Patch Changes

- Updated dependencies [3ec29dd]
  - @affordances/protocol@0.1.0
  - @affordances/core@0.1.0
