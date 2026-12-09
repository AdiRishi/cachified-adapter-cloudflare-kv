import { createExecutionContext, reset, waitOnExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildCacheKey } from "../src/utils";
import worker from "./worker";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe("Simulated worker integration tests", () => {
  const mockedData = {
    id: 1,
    name: "Leanne Graham",
    username: "Bret",
  };

  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(Response.json(mockedData)),
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await reset();
  });

  it("should build and respond through the Worker export", async () => {
    const response = await exports.default.fetch("https://www.worker.com?userId=1");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(mockedData);
  });
});

describe("Imported worker integration tests", () => {
  const mockedData = {
    id: 1,
    name: "Leanne Graham",
    username: "Bret",
  };
  let ctx: ExecutionContext;
  const keyPrefix = "mycache";

  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(Response.json(mockedData)),
    );
    ctx = createExecutionContext();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await reset();
  });

  it("should respond with mocked data and populate KV", async () => {
    const request = new IncomingRequest("http://example.com?userId=1");
    const response = await worker.fetch(request, env, ctx);
    await waitOnExecutionContext(ctx);
    expect(await response.json()).toEqual(mockedData);

    const storedValue = await env.KV.getWithMetadata(buildCacheKey("user-1", keyPrefix));
    expect(JSON.parse(storedValue.value ?? "{}")).toEqual(mockedData);
  });
});
