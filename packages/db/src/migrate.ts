import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const MAX_RETRIES = 5;

async function run() {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const pool = new Pool({ connectionString: url });
      const db = drizzle(pool);
      await migrate(db, { migrationsFolder: "./drizzle" });
      await pool.end();
      console.log("migrations applied");
      return;
    } catch (e) {
      lastErr = e;
      const backoff = 1000 * 2 ** (attempt - 1);
      console.warn(`migration attempt ${attempt}/${MAX_RETRIES} failed — retry in ${backoff}ms`);
      await new Promise((r) => setTimeout(r, backoff));
    }
  }
  console.error("migrations failed after retries:", lastErr);
  process.exit(1);
}

run();
