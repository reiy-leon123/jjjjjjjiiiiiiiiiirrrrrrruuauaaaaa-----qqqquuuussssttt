import { defineConfig } from "drizzle-kit";

const url = process.env.TURSO_DATABASE_URL || "file:./aruji-quest.db";
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

export default defineConfig({
  dialect: "turso",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: authToken ? { url, authToken } : { url },
});
