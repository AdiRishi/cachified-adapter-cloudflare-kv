export interface CloudflareKvGetOptions {
  type: "text";
  cacheTtl?: number;
}

export interface CloudflareKvGetWithMetadataResult<Metadata = unknown> {
  value: string | null;
  metadata: Metadata | null;
}

export interface CloudflareKvPutOptions {
  expiration?: number;
  expirationTtl?: number;
  metadata?: unknown;
}

/**
 * Minimal structural subset of Cloudflare Workers `KVNamespace` used by this adapter.
 * Compatible with `@cloudflare/workers-types` (v4 and v5) and `wrangler types` generated bindings.
 */
export interface CloudflareKvNamespace {
  getWithMetadata<Metadata = unknown>(
    key: string,
    options: CloudflareKvGetOptions,
  ): Promise<CloudflareKvGetWithMetadataResult<Metadata>>;
  put(key: string, value: string, options?: CloudflareKvPutOptions): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * Configuration options for the Cloudflare KV cache adapter.
 */
export interface CloudflareKvCacheConfig {
  /** The Cloudflare KV namespace binding. */
  kv: CloudflareKvNamespace;
  /** Optional prefix prepended to all keys managed by this adapter. */
  keyPrefix?: string;
  /** Optional name for the cache instance used by `@epic-web/cachified` reporters. Defaults to `"CloudflareKV"`. */
  name?: string;
  /** Optional Cloudflare KV edge read cache TTL in seconds (Cloudflare KV minimum is 30). */
  cacheTtl?: number;
}
