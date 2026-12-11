import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const env = config({ path: ".env.local", quiet: true }).parsed ?? {};

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Las pruebas usan la base mtg_test, nunca la de desarrollo.
    env: { ...env, DATABASE_URL: env.TEST_DATABASE_URL ?? "" },
    fileParallelism: false,
  },
});
