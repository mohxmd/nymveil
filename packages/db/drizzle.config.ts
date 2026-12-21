import { defineConfig } from "drizzle-kit";

// Generates SQL only. Alchemy applies the migrations to D1 on deploy and in dev.
export default defineConfig({
  schema: "./src/schema",
  out: "./src/migrations",
  dialect: "sqlite",
  casing: "snake_case",
});
