<div align="center">

# cachified-adapter-cloudflare-kv

</div>

<div align="center">

[![CI](https://github.com/AdiRishi/cachified-adapter-cloudflare-kv/actions/workflows/ci.yml/badge.svg)](https://github.com/AdiRishi/cachified-adapter-cloudflare-kv/actions/workflows/ci.yml) [![npm version](https://img.shields.io/npm/v/cachified-adapter-cloudflare-kv.svg?style=flat)](https://www.npmjs.com/package/cachified-adapter-cloudflare-kv) [![Coverage Status](https://coveralls.io/repos/github/AdiRishi/cachified-adapter-cloudflare-kv/badge.svg)](https://coveralls.io/github/AdiRishi/cachified-adapter-cloudflare-kv) ![GitHub License](https://img.shields.io/github/license/AdiRishi/cachified-adapter-cloudflare-kv) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](.github/CONTRIBUTING.md)

</div>

## Introduction

`cachified-adapter-cloudflare-kv` is a [Cloudflare KV](https://developers.cloudflare.com/kv/) cache adapter for [`@epic-web/cachified`](https://github.com/epicweb-dev/cachified). It stores cached values as JSON text in KV and stores `CacheMetadata` in KV metadata to support TTL expiration and stale-while-revalidate.

## Installation

```sh
pnpm add cachified-adapter-cloudflare-kv @epic-web/cachified
```

`@epic-web/cachified` is a peer dependency and must be installed separately. The adapter uses a structural `KVNamespace` type, so it works with `wrangler types` as well as `@cloudflare/workers-types` v4 and v5 without requiring an extra type dependency.

## Usage

```ts
import { cachified, type Cache } from "@epic-web/cachified";
import { cloudflareKvCacheAdapter } from "cachified-adapter-cloudflare-kv";

export interface Env {
    KV: KVNamespace;
}

export async function getUserById(
    userId: number,
    cache: Cache,
    ctx: ExecutionContext,
): Promise<Record<string, unknown>> {
    return cachified({
        key: `user-${userId}`,
        cache,
        async getFreshValue() {
            const response = await fetch(`https://jsonplaceholder.typicode.com/users/${userId}`);
            return response.json<Record<string, unknown>>();
        },
        ttl: 60_000, // 1 minute
        staleWhileRevalidate: 300_000, // 5 minutes
        waitUntil: ctx.waitUntil.bind(ctx), // .bind() preserves `this` on ExecutionContext
    });
}

export default {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        const cache = cloudflareKvCacheAdapter({
            kv: env.KV,
            keyPrefix: "mycache", // optional
            name: "CloudflareKV", // optional
            cacheTtl: 60, // optional, edge read cache TTL in seconds (min 30)
        });

        const url = new URL(request.url);
        const userId = Number.parseInt(url.searchParams.get("userId") ?? "1", 10);
        const user = await getUserById(userId, cache, ctx);
        return Response.json(user);
    },
} satisfies ExportedHandler<Env>;
```

## Configuration

`cloudflareKvCacheAdapter(config)` accepts:

- `kv`: The Cloudflare `KVNamespace` binding from your Worker `env`.
- `keyPrefix` (optional): Prefix prepended as `${keyPrefix}:${key}` to isolate keys when sharing a KV namespace.
- `name` (optional): Name used by `@epic-web/cachified` reporters. Defaults to `"CloudflareKV"`.
- `cacheTtl` (optional): Edge PoP read cache TTL in seconds passed to `kv.getWithMetadata()`. Cloudflare KV enforces a minimum of 30 seconds.

Create a KV namespace with Wrangler:

```sh
npx wrangler kv namespace create MY_KV
```

Then add the binding to your `wrangler.jsonc`:

```jsonc
{
    "kv_namespaces": [
        {
            "binding": "KV",
            "id": "<YOUR_NAMESPACE_ID>",
        },
    ],
}
```

## Contributing

Check [contributing guidelines](.github/CONTRIBUTING.md) before opening a pull request.

## Acknowledgments

- [@epic-web/cachified](https://github.com/epicweb-dev/cachified)
- [Cloudflare KV](https://developers.cloudflare.com/kv/)
