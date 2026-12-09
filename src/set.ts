import { type CacheEntry, totalTtl } from "@epic-web/cachified";
import type { CloudflareKvNamespace, CloudflareKvPutOptions } from "./types";
import { buildCacheKey } from "./utils";

// Cloudflare KV rejects expirationTtl values below 60 seconds.
const MIN_KV_EXPIRATION_TTL_SECONDS = 60;

export async function setOperation<Value = unknown>(
  kv: CloudflareKvNamespace,
  key: string,
  value: CacheEntry<Value>,
  keyPrefix?: string,
): Promise<Value> {
  const serializedValue = JSON.stringify(value.value);
  if (serializedValue === undefined) {
    throw new TypeError(`Cannot serialize cache value for key "${key}" to JSON`);
  }

  const cacheKey = buildCacheKey(key, keyPrefix);
  const ttlMs = totalTtl(value.metadata);
  const options: CloudflareKvPutOptions = {
    metadata: value.metadata,
  };
  if (Number.isFinite(ttlMs)) {
    options.expirationTtl = Math.max(Math.ceil(ttlMs / 1000), MIN_KV_EXPIRATION_TTL_SECONDS);
  }

  await kv.put(cacheKey, serializedValue, options);
  return value.value;
}
