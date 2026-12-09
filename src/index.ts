import type { Cache } from "@epic-web/cachified";
import { deleteOperation } from "./delete";
import { getOperation } from "./get";
import { setOperation } from "./set";
import type { CloudflareKvCacheConfig } from "./types";

export type {
  CloudflareKvCacheConfig,
  CloudflareKvGetOptions,
  CloudflareKvGetWithMetadataResult,
  CloudflareKvNamespace,
  CloudflareKvPutOptions,
} from "./types";

/**
 * Creates a `@epic-web/cachified` cache adapter backed by Cloudflare Workers KV.
 */
export function cloudflareKvCacheAdapter<Value = unknown>(
  config: CloudflareKvCacheConfig,
): Cache<Value> {
  return {
    name: config.name ?? "CloudflareKV",
    get: (key) => getOperation<Value>(config.kv, key, config.keyPrefix, config.cacheTtl),
    set: (key, value) => setOperation<Value>(config.kv, key, value, config.keyPrefix),
    delete: (key) => deleteOperation(config.kv, key, config.keyPrefix),
  };
}
