import { cachified, type Cache } from "@epic-web/cachified";
import { cloudflareKvCacheAdapter } from "../src/index";

export interface WorkerEnv {
  KV: KVNamespace;
}

export async function getUserById(
  userId: number,
  cache: Cache,
  ctx: ExecutionContext,
): Promise<Record<string, unknown>> {
  return cachified({
    key: `user-${userId}`,
    cache,
    async getFreshValue() {
      const response = await fetch(`https://jsonplaceholder.typicode.com/users/${userId}`);
      return response.json<Record<string, unknown>>();
    },
    ttl: 60_000,
    staleWhileRevalidate: 300_000,
    waitUntil: ctx.waitUntil.bind(ctx),
  });
}

const handler = {
  async fetch(request, env, ctx): Promise<Response> {
    const cache = cloudflareKvCacheAdapter({
      kv: env.KV,
      keyPrefix: "mycache",
      name: "CloudflareKV",
    });

    const url = new URL(request.url);
    const userId = Number.parseInt(url.searchParams.get("userId") ?? "0", 10);

    if (Number.isNaN(userId) || userId <= 0) {
      return new Response("Invalid userId", { status: 400 });
    }

    const user = await getUserById(userId, cache, ctx);
    return Response.json(user);
  },
} satisfies ExportedHandler<WorkerEnv>;

export default handler;
