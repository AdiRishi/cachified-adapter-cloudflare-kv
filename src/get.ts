import type { CacheEntry, CacheMetadata } from "@epic-web/cachified";
import type { CloudflareKvGetOptions, CloudflareKvNamespace } from "./types";
import { buildCacheKey } from "./utils";

export async function getOperation<Value = unknown>(
  kv: CloudflareKvNamespace,
  key: string,
  keyPrefix?: string,
  cacheTtl?: number,
): Promise<CacheEntry<Value> | null> {
  const cacheKey = buildCacheKey(key, keyPrefix);
  const options: CloudflareKvGetOptions =
    cacheTtl === undefined ? { type: "text" } : { type: "text", cacheTtl };
  const { value, metadata } = await kv.getWithMetadata<CacheMetadata>(cacheKey, options);
  if (value === null || metadata === null) {
    return null;
  }
  // KV stores serialized JSON text so a cached `null` ("null") stays distinct from a cache miss (null).
  // Value validation is delegated to @epic-web/cachified's checkValue / Standard Schema.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const jsonValue = JSON.parse(value) as Value;
  return {
    value: jsonValue,
    metadata,
  };
}
