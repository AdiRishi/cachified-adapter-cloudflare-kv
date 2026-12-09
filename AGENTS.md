# AGENTS.md

This file provides guidance to AI Agents when working with code in this repository.

## Overview

This is a Cloudflare KV adapter for `@epic-web/cachified`. The adapter implements the `Cache` interface from `@epic-web/cachified` with `get`, `set`, and `delete` operations backed by Cloudflare Workers KV.

## Development commands

```bash
# Install dependencies
pnpm install

# Build the library (outputs ESM + CJS + types to dist/, validates with publint and attw)
pnpm build

# Type checking (checks both src/ and tests/)
pnpm typecheck

# Linting and formatting
pnpm lint        # Run oxlint --type-aware and oxfmt --check
pnpm lint:fix    # Auto-fix lint issues and format
pnpm format      # Format files with oxfmt

# Testing
pnpm test        # Run Vitest suite in workerd with Istanbul coverage
pnpm test:watch  # Run Vitest in watch mode
pnpm test:ui     # Run tests with Vitest UI
```

## Architecture

### Core implementation

The adapter is split into modular files in `src/`:

- **index.ts**: Entry point exporting `cloudflareKvCacheAdapter()` and public TypeScript types
- **types.ts**: Structural `CloudflareKvNamespace` interface and `CloudflareKvCacheConfig` type (no `@cloudflare/workers-types` peer dependency required)
- **get.ts**: Reads values and metadata via `kv.getWithMetadata(..., { type: "text", cacheTtl? })`, returning `null` if either value or metadata is missing
- **set.ts**: Serializes values as JSON (throwing `TypeError` for non-serializable values like `undefined`) and converts `@epic-web/cachified`'s `totalTtl()` (ms) to KV `expirationTtl` (seconds, minimum 60, omitted for non-finite TTLs)
- **delete.ts**: Deletes prefixed or unprefixed cache keys
- **utils.ts**: `buildCacheKey()` applies optional `${keyPrefix}:${key}` prefixing

### Key design patterns

- **Structural KV typing**: `CloudflareKvNamespace` accepts real `KVNamespace` bindings from `wrangler types`, `@cloudflare/workers-types` v4, and `@cloudflare/workers-types` v5 without coupling consumers to a workers-types version.
- **Text reads for `null` fidelity**: `getOperation` reads KV entries as `"text"` and runs `JSON.parse()` so a cached `null` (`"null"`) stays distinct from a cache miss (`null`).
- **TTL handling**: Uses `totalTtl()` from `@epic-web/cachified` (`ttl + swr`), rounds up to seconds, clamps to Cloudflare KV's 60-second minimum, and omits `expirationTtl` when TTL is non-finite.
- **Metadata storage**: Stores `CacheMetadata` (`createdTime`, `ttl`, `swr`) in KV metadata for stale-while-revalidate behavior.
- **Edge read caching**: Optional `cacheTtl` forwards to `kv.getWithMetadata()` when configured.

## Testing

Tests run inside the Cloudflare Workers runtime (`workerd`) via `@cloudflare/vitest-plugin` and Vitest 5 (`vitest.config.ts`), using `wrangler.vitest.jsonc` with a `KV` binding.

- Use `import { env, exports } from "cloudflare:workers"` for bindings and worker dispatch.
- Use `reset()` from `cloudflare:test` in `afterEach` hooks to clear KV state between tests.
- Coverage uses `@vitest/coverage-istanbul` (required for `workerd`).

Key test files:

- **tests/adapter.test.ts**: Integration tests for `@epic-web/cachified` workflows (TTL, SWR, `cachifiedWithMetadata`, `cacheTtl`, delete on invalid checkValue, missing metadata)
- **tests/get.test.ts**, **tests/set.test.ts**, **tests/delete.test.ts**, **tests/index.test.ts**, **tests/utils.test.ts**: Unit tests for individual operations and config forwarding
- **tests/worker.test.ts**: End-to-end Worker tests via `exports.default.fetch` and direct `worker.fetch`

## Build and toolchain

- **Package manager**: `pnpm` (v12, configured in `pnpm-workspace.yaml`). Always use `pnpm`.
- **Bundler**: `tsdown` (Rolldown-based, `tsdown.config.ts`) outputs dual ESM (`dist/index.js` + `dist/index.d.ts`) and CJS (`dist/index.cjs` + `dist/index.d.cts`), externalizing `@epic-web/cachified`, and validates package exports with `publint` and `@arethetypeswrong/core` (`attw`).
- **Compiler**: TypeScript 7 (`tsconfig.json` and `tests/tsconfig.json`) with `isolatedDeclarations`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, and `noUncheckedIndexedAccess`.
- **Linting and formatting**: `oxlint` with `oxlint-tsgolint` (`--type-aware`) and `oxfmt` (`.oxlintrc.json`, `.oxfmtrc.json`).

## Contributing requirements

1. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` before submitting PRs.
2. Maintain tests for behavioral changes.
3. Add a changeset with `pnpm changeset` when releasing package changes.
