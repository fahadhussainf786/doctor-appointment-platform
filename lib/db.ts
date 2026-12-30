// Step 5 flow: DATA connection. This file connects app to PostgreSQL.
// Simple meaning: one shared connection pool, link comes from DATABASE_URL.
import { Pool } from "pg"; // PostgreSQL connection tool.

let pool: Pool | null = null; // Saved pool, null means not connected yet.

export function getPool(): Pool { // Give database pool, make it first time only.
  const url = process.env.DATABASE_URL; // Read database link from secret env setting.
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local first."); // Clear error if database link is missing.
  if (!pool) pool = new Pool({ connectionString: url }); // Make pool once, reuse it for every query.
  return pool; // Give same pool back every time.
} // End of getPool function.
