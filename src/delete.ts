import type { CloudflareKvNamespace } from "./types";
import { buildCacheKey } from "./utils";

export async function deleteOperation(
  kv: CloudflareKvNamespace,
  key: string,
  keyPrefix?: string,
): Promise<void> {
  const cacheKey = buildCacheKey(key, keyPrefix);
  await kv.delete(cacheKey);
}
