import { reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, test } from "vitest";
import { deleteOperation } from "../src/delete";
import { buildCacheKey } from "../src/utils";

describe("deleteOperation()", () => {
  afterEach(async () => {
    await reset();
  });
  test("should delete a value with no key prefix", async () => {
    const key = "test-key";
    await env.KV.put(buildCacheKey(key), "Test data");
    await deleteOperation(env.KV, key);
    expect(await env.KV.get(buildCacheKey(key))).toBeNull();
  });

  test("should delete a value with a key prefix", async () => {
    const key = "test-key";
    const keyPrefix = "testPrefix";
    await env.KV.put(buildCacheKey(key, keyPrefix), "Test data with prefix");
    await deleteOperation(env.KV, key, keyPrefix);
    expect(await env.KV.get(buildCacheKey(key, keyPrefix))).toBeNull();
  });

  test("should handle deletion of non-existent keys gracefully", async () => {
    const deletionResult = await deleteOperation(env.KV, "non-existent-key");
    expect(deletionResult).toBeUndefined();
  });

  test("should not affect other keys when deleting a specific key", async () => {
    const keyToDelete = "key-to-delete";
    const keyToKeep = "key-to-keep";
    await env.KV.put(buildCacheKey(keyToDelete), "Test data");
    await env.KV.put(buildCacheKey(keyToKeep), "Test data");
    await deleteOperation(env.KV, keyToDelete);

    expect(await env.KV.get(buildCacheKey(keyToDelete))).toBeNull();
    expect(await env.KV.get(buildCacheKey(keyToKeep))).toEqual("Test data");
  });
});
