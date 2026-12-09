import type { CacheEntry, CacheMetadata } from "@epic-web/cachified";
import { reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, test, vi } from "vitest";
import { setOperation } from "../src/set";
import { buildCacheKey } from "../src/utils";

describe("setOperation()", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await reset();
  });

  test("should store a value with no key prefix", async () => {
    const key = "test-key";
    const value = { data: "Test data" };
    const metadata: CacheMetadata = { createdTime: Date.now() };
    const cacheEntry: CacheEntry = { value, metadata };

    const result = await setOperation(env.KV, key, cacheEntry);
    expect(result).toEqual(cacheEntry.value);
    const storedValue = await env.KV.get(buildCacheKey(key), "json");
    expect(storedValue).toEqual(value);
  });

  test("should store a value with a key prefix", async () => {
    const key = "test-key";
    const keyPrefix = "testPrefix";
    const value = { data: "Test data with prefix" };
    const metadata: CacheMetadata = { createdTime: Date.now() };
    const cacheEntry: CacheEntry = { value, metadata };

    const result = await setOperation(env.KV, key, cacheEntry, keyPrefix);
    expect(result).toEqual(cacheEntry.value);
    const storedValue = await env.KV.get(buildCacheKey(key, keyPrefix), "json");
    expect(storedValue).toEqual(value);
  });

  test("should store and retrieve primitive string values", async () => {
    const key = "non-json-key";
    const stringValue = "Non-JSON string";
    const cacheEntry: CacheEntry = { value: stringValue, metadata: { createdTime: Date.now() } };

    await setOperation(env.KV, key, cacheEntry);
    const storedValue = await env.KV.get(buildCacheKey(key), "text");
    expect(storedValue).not.toBeNull();
    expect(JSON.parse(storedValue ?? "")).toBe(stringValue);
  });

  test("should store metadata alongside the value", async () => {
    const key = "key-with-ttl";
    const value = { data: "Test data with TTL" };
    const metadata: CacheMetadata = { createdTime: Date.now(), ttl: 3600 };
    const cacheEntry: CacheEntry = { value, metadata };

    await setOperation(env.KV, key, cacheEntry);
    const storedMetadata = await env.KV.getWithMetadata<CacheMetadata>(buildCacheKey(key));
    expect(storedMetadata.metadata).toEqual(metadata);
  });

  test("should clamp short TTLs to Cloudflare KV minimum of 60 seconds and sum ttl + swr", async () => {
    const putSpy = vi.spyOn(env.KV, "put");

    const shortMeta: CacheMetadata = { createdTime: Date.now(), ttl: 5_000, swr: 0 };
    await setOperation(env.KV, "short", { value: "v1", metadata: shortMeta });
    expect(putSpy).toHaveBeenLastCalledWith("short", '"v1"', {
      metadata: shortMeta,
      expirationTtl: 60,
    });

    const longMeta: CacheMetadata = { createdTime: Date.now(), ttl: 60_000, swr: 90_500 };
    await setOperation(env.KV, "long", { value: "v2", metadata: longMeta });
    expect(putSpy).toHaveBeenLastCalledWith("long", '"v2"', {
      metadata: longMeta,
      expirationTtl: 151,
    });
  });

  test("should omit expirationTtl when total TTL is Infinity", async () => {
    const putSpy = vi.spyOn(env.KV, "put");
    const metadata: CacheMetadata = { createdTime: Date.now(), ttl: null };
    const value = { data: "Test data with no expiration" };

    await setOperation(env.KV, "key-with-infinity-ttl", { value, metadata });
    expect(putSpy).toHaveBeenCalledWith("key-with-infinity-ttl", JSON.stringify(value), {
      metadata,
    });

    const storedMetadata = await env.KV.getWithMetadata<CacheMetadata>("key-with-infinity-ttl");
    expect(storedMetadata.metadata).toEqual(metadata);
    expect(storedMetadata.metadata?.ttl).toBeNull();
  });

  test("should throw TypeError when value cannot be serialized to JSON", async () => {
    const cacheEntry: CacheEntry<undefined> = {
      value: undefined,
      metadata: { createdTime: Date.now(), ttl: 60_000 },
    };

    await expect(setOperation(env.KV, "undef-key", cacheEntry)).rejects.toThrow(TypeError);
  });
});
