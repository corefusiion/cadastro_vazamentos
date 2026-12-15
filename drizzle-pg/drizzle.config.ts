// Config do drizzle-kit para o schema PostgreSQL (Supabase).
// Uso: DATABASE_URL=postgres://... npx drizzle-kit generate|migrate
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./schema.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
