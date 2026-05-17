import type { Config } from "drizzle-kit";

export default {
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://keel:keel@localhost:55432/keel",
  },
  strict: true,
  verbose: true,
} satisfies Config;
