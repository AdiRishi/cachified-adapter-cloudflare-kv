import {
  cachified,
  cachifiedWithMetadata,
  type Cache,
  type CacheMetadata,
} from "@epic-web/cachified";
import { reset } from "cloudflare:test";
import { env as miniflareEnv } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import { cloudflareKvCacheAdapter } from "../src/index";

type User = {
  id: number;
  name: string;
  username: string;
};

type TestEnv = {
  KV: KVNamespace;
  CACHIFIED_KV_CACHE: Cache<User>;
};

function getUser(userId: number): Promise<User> {
  return Promise.resolve({
    id: userId,
    name: "John Doe",
    username: "johndoe",
  });
}

function validateCache(_value: unknown): boolean {
  return true;
}

const testHelpers = {
  getUser,
  validateCache,
};

function getUserById(userId: number, ttl: number, swr: number, env: TestEnv): Promise<User> {
  return cachified({
    key: `user-${userId}`,
    cache: env.CACHIFIED_KV_CACHE,
    async getFreshValue() {
      return testHelpers.getUser(userId);
    },
    checkValue: testHelpers.validateCache,
    ttl,
    swr,
  });
}

async function readKvEntry(kv: KVNamespace, key: string) {
  const { value, metadata } = await kv.getWithMetadata<CacheMetadata>(key);
  return {
    metadata,
    value: JSON.parse(value ?? '""') as unknown,
  };
}

describe("Adapter integration tests - no swr", () => {
  const TTL_TIME_MS = 60_000;
  let env: TestEnv;
  let startingSystemTime: number;
  let getUserMock: MockInstance<typeof testHelpers.getUser>;

  beforeEach(() => {
    startingSystemTime = new Date("2026-01-01T00:00:00.000Z").valueOf();
    vi.useFakeTimers();
    vi.setSystemTime(startingSystemTime);
    env = {
      KV: miniflareEnv.KV,
      CACHIFIED_KV_CACHE: cloudflareKvCacheAdapter<User>({
        kv: miniflareEnv.KV,
      }),
    };
    getUserMock = vi.spyOn(testHelpers, "getUser");
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await reset();
  });

  test("should store and retrieve a value from the cache", async () => {
    const user = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user).toEqual({ id: 1, name: "John Doe", username: "johndoe" });

    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime,
        swr: 0,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "John Doe", username: "johndoe" },
    });
    expect(getUserMock).toHaveBeenCalledTimes(1);

    const user2 = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user2).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);
  });

  test("should reuse the cache if the ttl has not expired", async () => {
    await getUserById(1, TTL_TIME_MS, 0, env);
    expect(getUserMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(startingSystemTime + TTL_TIME_MS / 2);

    const user2 = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user2).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);

    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime,
        swr: 0,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "John Doe", username: "johndoe" },
    });
  });

  test("should fetch a fresh value when the ttl has expired", async () => {
    await getUserById(1, TTL_TIME_MS, 0, env);
    expect(getUserMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(startingSystemTime + TTL_TIME_MS);
    await vi.advanceTimersByTimeAsync(TTL_TIME_MS + 1);

    const user2 = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user2).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(2);
    await vi.runAllTimersAsync();

    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime + TTL_TIME_MS + TTL_TIME_MS + 1,
        swr: 0,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "John Doe", username: "johndoe" },
    });
  });

  test("should treat an existing KV entry without metadata as a cache miss", async () => {
    await env.KV.put("user-1", JSON.stringify({ id: 1, name: "Orphan", username: "orphan" }));

    const user = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);
  });

  test("should work with cachifiedWithMetadata and cacheTtl", async () => {
    const cache = cloudflareKvCacheAdapter<User>({
      kv: miniflareEnv.KV,
      keyPrefix: "meta",
      cacheTtl: 60,
    });

    const first = await cachifiedWithMetadata({
      key: "user-1",
      cache,
      getFreshValue: () => testHelpers.getUser(1),
      ttl: TTL_TIME_MS,
    });
    expect(first.value).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(first.status).toBe("MISS");

    const second = await cachifiedWithMetadata({
      key: "user-1",
      cache,
      getFreshValue: () => testHelpers.getUser(1),
      ttl: TTL_TIME_MS,
    });
    expect(second.value).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(second.status).toBe("HIT");
    expect(getUserMock).toHaveBeenCalledTimes(1);
  });
});

describe("Adapter integration tests - with swr", () => {
  const TTL_TIME_MS = 60_000;
  const STALE_WHILE_REVALIDATE_TIME_MS = 300_000;
  let env: TestEnv;
  let startingSystemTime: number;
  let getUserMock: MockInstance<typeof testHelpers.getUser>;

  beforeEach(() => {
    startingSystemTime = new Date("2026-01-01T00:00:00.000Z").valueOf();
    vi.useFakeTimers();
    vi.setSystemTime(startingSystemTime);
    env = {
      KV: miniflareEnv.KV,
      CACHIFIED_KV_CACHE: cloudflareKvCacheAdapter<User>({
        kv: miniflareEnv.KV,
      }),
    };
    getUserMock = vi.spyOn(testHelpers, "getUser");
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await reset();
  });

  test("should store and retrieve a value from the cache", async () => {
    const user = await getUserById(1, TTL_TIME_MS, STALE_WHILE_REVALIDATE_TIME_MS, env);
    expect(user).toEqual({ id: 1, name: "John Doe", username: "johndoe" });

    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime,
        swr: STALE_WHILE_REVALIDATE_TIME_MS,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "John Doe", username: "johndoe" },
    });
    expect(getUserMock).toHaveBeenCalledTimes(1);

    const user2 = await getUserById(1, TTL_TIME_MS, STALE_WHILE_REVALIDATE_TIME_MS, env);
    expect(user2).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);
  });

  test("should reuse the cache if the ttl has not expired", async () => {
    await getUserById(1, TTL_TIME_MS, STALE_WHILE_REVALIDATE_TIME_MS, env);
    expect(getUserMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(startingSystemTime + TTL_TIME_MS / 2);

    const user2 = await getUserById(1, TTL_TIME_MS, STALE_WHILE_REVALIDATE_TIME_MS, env);
    expect(user2).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);

    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime,
        swr: STALE_WHILE_REVALIDATE_TIME_MS,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "John Doe", username: "johndoe" },
    });
  });

  test("should return stale value and revalidate in the background within swr window", async () => {
    await getUserById(1, TTL_TIME_MS, STALE_WHILE_REVALIDATE_TIME_MS, env);
    expect(getUserMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(startingSystemTime + TTL_TIME_MS * 2);

    const currentCacheValue = await env.CACHIFIED_KV_CACHE.get("user-1");
    expect(currentCacheValue).not.toBeNull();
    if (!currentCacheValue) {
      throw new Error("Expected cache entry to exist");
    }
    await env.CACHIFIED_KV_CACHE.set("user-1", {
      ...currentCacheValue,
      value: { ...currentCacheValue.value, name: "CACHE_OVERRIDE" },
    });

    const user2 = await getUserById(1, TTL_TIME_MS, STALE_WHILE_REVALIDATE_TIME_MS, env);
    expect(user2).toEqual({ id: 1, name: "CACHE_OVERRIDE", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime + TTL_TIME_MS * 2,
        swr: STALE_WHILE_REVALIDATE_TIME_MS,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "John Doe", username: "johndoe" },
    });
    expect(getUserMock).toHaveBeenCalledTimes(2);
  });
});

describe("Adapter integration tests - delete", () => {
  const TTL_TIME_MS = 60_000;
  let env: TestEnv;
  let startingSystemTime: number;
  let getUserMock: MockInstance<typeof testHelpers.getUser>;
  let checkValueMock: MockInstance<typeof testHelpers.validateCache>;
  let deleteMock: MockInstance<Cache<User>["delete"]>;

  beforeEach(() => {
    startingSystemTime = new Date("2026-01-01T00:00:00.000Z").valueOf();
    vi.useFakeTimers();
    vi.setSystemTime(startingSystemTime);
    env = {
      KV: miniflareEnv.KV,
      CACHIFIED_KV_CACHE: cloudflareKvCacheAdapter<User>({
        kv: miniflareEnv.KV,
      }),
    };
    getUserMock = vi.spyOn(testHelpers, "getUser");
    checkValueMock = vi.spyOn(testHelpers, "validateCache");
    deleteMock = vi.spyOn(env.CACHIFIED_KV_CACHE, "delete");
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await reset();
  });

  test("should delete value from cache when checkValue returns false", async () => {
    const user = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user).toEqual({ id: 1, name: "John Doe", username: "johndoe" });
    expect(getUserMock).toHaveBeenCalledTimes(1);

    checkValueMock.mockImplementationOnce(() => false);
    getUserMock.mockImplementationOnce(() =>
      Promise.resolve({ id: 1, name: "FRESH_OVERRIDE", username: "johndoe" }),
    );

    const user2 = await getUserById(1, TTL_TIME_MS, 0, env);
    expect(user2).toEqual({ id: 1, name: "FRESH_OVERRIDE", username: "johndoe" });
    expect(deleteMock).toHaveBeenCalledTimes(1);

    expect(await readKvEntry(env.KV, "user-1")).toEqual({
      metadata: {
        createdTime: startingSystemTime,
        swr: 0,
        ttl: TTL_TIME_MS,
      },
      value: { id: 1, name: "FRESH_OVERRIDE", username: "johndoe" },
    });
  });
});
