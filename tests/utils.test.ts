import { describe, expect, test } from "vitest";
import { buildCacheKey } from "../src/utils";

describe("buildCacheKey", () => {
  test("should return the given key when no prefix is provided", () => {
    expect(buildCacheKey("testKey")).toBe("testKey");
  });

  test("should return a composite key with prefix when provided", () => {
    expect(buildCacheKey("testKey", "testPrefix")).toBe("testPrefix:testKey");
  });

  test("should return the given key when the prefix is an empty string", () => {
    expect(buildCacheKey("testKey", "")).toBe("testKey");
  });

  test("should handle keys with special characters", () => {
    expect(buildCacheKey("testKey$123", "test!Prefix")).toBe("test!Prefix:testKey$123");
  });
});
