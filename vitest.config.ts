import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: {
        configPath: "./wrangler.vitest.jsonc",
      },
    }),
  ],
  test: {
    reporters: ["verbose"],
    coverage: {
      provider: "istanbul",
      reporter: ["text", "html", "clover", "json"],
      include: ["src/**/*.ts"],
    },
  },
});
