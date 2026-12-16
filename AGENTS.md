# opencode-interpreters-plugin

## Tech Stack
- Runtime: Bun
- Language: TypeScript (strict)
- Linting/Formatting: Biome
- Packaging: Nix flake package output and default overlay (local plugin directory)

## Build Commands
```bash
# Install dependencies
bun install

# Build plugin
bun run build

# Typecheck
bun run typecheck

# Run linting
bun run lint

# Run formatting
bun run format

# Run tests
bun test
```

## Project Structure
```
src/              # Source code
tests/            # Test files (mirrors src/ structure)
script/           # Utility scripts
dist/             # Build output
package.json      # Dependencies and scripts
tsconfig.json     # TypeScript config
biome-all.jsonc   # Enables ALL rules at "error" (except nursery)
biome.jsonc       # Extends biome-all.jsonc, disables/tunes rules per project
CODE_STYLE.md     # Code style guide (read before writing code)
flake.nix         # Nix package, overlay, and dev shell
nix/package.nix   # Package derivation and default bunDepsHash
```

## Conventions

- **Test files**: `tests/*.test.ts` mirroring `src/` structure. Use relative `../src/` imports (not `@/` aliases) in test files.
- **Path aliases**: `@/` maps to `./src/` via tsconfig `paths`. Works in source files and Bun test runner.
- **Import style**: `import type { Foo }` must be a **separate statement** from value imports. Never use inline `import { type Foo }`.

## Dependency constraints

- `effect` is a direct dependency pinned to `4.0.0-beta.83`, matching `@opencode-ai/plugin` (and
  opencode v1). The v1 entrypoint imports `effect` directly (`src/opencode-types.ts`). Do not add a
  dependency that hoists a different `effect` version — notably the v2 SDK `@opencode/plugin`, which
  needs `4.1.0` — it silently breaks the v1 shell override at runtime. If v2 ever needs `effect` at
  runtime, split the v1/v2 entrypoints into separate bundles.

## Agent Rules

- **Do not modify `biome.jsonc` or `biome-all.jsonc`** without explicit user instruction. These files define the project's linting and formatting configuration and should only change when the user explicitly requests it.
- **Read `CODE_STYLE.md` before writing code** and follow its rules. Read it when you need it, not at session start, to conserve context.
- **Never stage or commit LLM-session artifacts** (plans, implementation instructions, context files, half-baked notes) to this repository. These are ephemeral; they are for the LLM session's consumption only and pollute the project history for human maintainers.
  - Tip: Add `.ignoreme/` to your global gitignore (`~/.config/git/ignore`) to keep such artifacts out of all repos automatically.
