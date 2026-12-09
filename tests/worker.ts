import { cachified } from "@epic-web/cachified";
import { env, waitUntil } from "cloudflare:workers";
import { cloudflareKvCacheAdapter } from "../src/index";

const cache = cloudflareKvCacheAdapter({
  kv: env.KV,
  keyPrefix: "mycache",
  name: "CloudflareKV",
});

export async function getUserById(userId: number): Promise<Record<string, unknown>> {
  return cachified({
    key: `user-${userId}`,
    cache,
    async getFreshValue() {
      const response = await fetch(`https://jsonplaceholder.typicode.com/users/${userId}`);
      return response.json<Record<string, unknown>>();
    },
    ttl: 60_000,
    staleWhileRevalidate: 300_000,
    waitUntil,
  });
}

const handler = {
  async fetch(request): Promise<Response> {
    const url = new URL(request.url);
    const userId = Number.parseInt(url.searchParams.get("userId") ?? "0", 10);

    if (Number.isNaN(userId) || userId <= 0) {
      return new Response("Invalid userId", { status: 400 });
    }

    const user = await getUserById(userId);
    return Response.json(user);
  },
} satisfies ExportedHandler;

export default handler;
