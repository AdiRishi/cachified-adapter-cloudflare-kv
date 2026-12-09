import { reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getOperation } from "../src/get";
import { buildCacheKey } from "../src/utils";

describe("getOperation()", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await reset();
  });

  test("should return null if the key is not found", async () => {
    const value = await getOperation(env.KV, "nonexistent-key");
    expect(value).toBeNull();
  });

  test("should return null if a key exists without metadata", async () => {
    const key = "key-without-metadata";
    await env.KV.put(buildCacheKey(key), JSON.stringify({ data: "orphan" }));

    const cacheEntry = await getOperation(env.KV, key);
    expect(cacheEntry).toBeNull();
  });

  test("should return the correct value for an existing key", async () => {
    const key = "existing-key";
    const expectedValue = { data: "This is a test object." };
    const expectedMetadata = { createdTime: Date.now() };
    await env.KV.put(buildCacheKey(key), JSON.stringify(expectedValue), {
      metadata: expectedMetadata,
    });

    const cacheEntry = await getOperation(env.KV, key);
    expect(cacheEntry).toEqual({ value: expectedValue, metadata: expectedMetadata });
  });

  test("should return the correct value with a key prefix", async () => {
    const key = "key-with-prefix";
    const keyPrefix = "testPrefix";
    const expectedValue = { data: "This is a test object with prefix." };
    const expectedMetadata = { createdTime: Date.now() };
    await env.KV.put(buildCacheKey(key, keyPrefix), JSON.stringify(expectedValue), {
      metadata: expectedMetadata,
    });

    const cacheEntry = await getOperation(env.KV, key, keyPrefix);
    expect(cacheEntry).toEqual({ value: expectedValue, metadata: expectedMetadata });
  });

  test("should handle JSON stringified primitive values", async () => {
    const key = "stringified-primitive-key";
    const stringValue = "Non-JSON string";
    const expectedMetadata = { createdTime: Date.now() };
    await env.KV.put(buildCacheKey(key), JSON.stringify(stringValue), {
      metadata: expectedMetadata,
    });

    const cacheEntry = await getOperation(env.KV, key);
    expect(cacheEntry).toEqual({ value: stringValue, metadata: expectedMetadata });
  });

  test("should distinguish a cached null value from a cache miss", async () => {
    const key = "null-value-key";
    const expectedMetadata = { createdTime: Date.now() };
    await env.KV.put(buildCacheKey(key), JSON.stringify(null), {
      metadata: expectedMetadata,
    });

    const cacheEntry = await getOperation<null>(env.KV, key);
    expect(cacheEntry).toEqual({ value: null, metadata: expectedMetadata });
  });

  test("should throw an error for invalid JSON values", async () => {
    const key = "non-stringified-non-json-key";
    const expectedMetadata = { createdTime: Date.now() };
    await env.KV.put(buildCacheKey(key), "Non-JSON string", {
      metadata: expectedMetadata,
    });

    await expect(getOperation(env.KV, key)).rejects.toThrow(SyntaxError);
  });

  test("should return the correct metadata for an existing key", async () => {
    const key = "key-with-metadata";
    const expectedValue = { data: "This is a test object with metadata." };
    const expectedMetadata = { createdTime: Date.now(), ttl: 3600 };
    await env.KV.put(buildCacheKey(key), JSON.stringify(expectedValue), {
      metadata: expectedMetadata,
    });

    const cacheEntry = await getOperation(env.KV, key);
    expect(cacheEntry).toEqual({ value: expectedValue, metadata: expectedMetadata });
  });

  test("should omit cacheTtl option when not provided", async () => {
    const getSpy = vi.spyOn(env.KV, "getWithMetadata");

    await getOperation(env.KV, "k1");
    expect(getSpy).toHaveBeenLastCalledWith("k1", { type: "text" });
  });
});
