declare namespace Cloudflare {
  interface Env {
    KV: KVNamespace;
    ENVIRONMENT: string;
  }

  interface Exports {
    default: Fetcher;
  }
}
