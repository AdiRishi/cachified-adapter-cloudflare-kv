---
"cachified-adapter-cloudflare-kv": minor
---

Modernize Cloudflare KV typing, edge read caching, and runtime edge-case handling:

- Support `@epic-web/cachified` 5.7 (including `cachifiedWithMetadata`) while keeping peer compatibility with `^5.6.1`.
- Replace `@cloudflare/workers-types/2023-07-01` imports with a structural `CloudflareKvNamespace` type and remove `@cloudflare/workers-types` from `peerDependencies`, supporting `wrangler types` as well as `@cloudflare/workers-types` v4 and v5.
- Add optional `cacheTtl` configuration forwarded to `kv.getWithMetadata()`.
- Return `null` when an existing KV entry has no metadata instead of returning invalid metadata, and throw `TypeError` when a value cannot be serialized to JSON (such as `undefined`).
- Ship split ESM (`dist/index.js` + `dist/index.d.ts`) and CJS (`dist/index.cjs` + `dist/index.d.cts`) builds validated with `publint` and `@arethetypeswrong/core`, updating `engines.node` to `>=22`.
