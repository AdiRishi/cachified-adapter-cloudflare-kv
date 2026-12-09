import { env } from "cloudflare:workers";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cloudflareKvCacheAdapter } from "../src/index";

describe("cloudflareKvCacheAdapter()", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("should default cache name to CloudflareKV", () => {
    const adapter = cloudflareKvCacheAdapter({ kv: env.KV });
    expect(adapter.name).toBe("CloudflareKV");
  });

  test("should set a custom cache name", () => {
    const adapter = cloudflareKvCacheAdapter({ kv: env.KV, name: "TestCache" });
    expect(adapter.name).toBe("TestCache");
  });

  test("should forward cacheTtl to KV getWithMetadata", async () => {
    const getSpy = vi.spyOn(env.KV, "getWithMetadata");
    const adapter = cloudflareKvCacheAdapter({ kv: env.KV, keyPrefix: "app", cacheTtl: 60 });

    await adapter.get("user-1");

    expect(getSpy).toHaveBeenCalledWith("app:user-1", {
      type: "text",
      cacheTtl: 60,
    });
  });
});
