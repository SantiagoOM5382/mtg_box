import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local", quiet: true });

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // En Neon las migraciones van por la conexión directa (sin pooler).
    url: (process.env.DRIZZLE_TARGET === "test"
      ? process.env.TEST_DATABASE_URL
      : process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL)!,
  },
});
