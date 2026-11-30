import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { join } from "node:path";

/** Apply pending migrations before workers or controllers access the daemon's database. */
export function openDatabase(path: string) {
  const sqlite = new Database(path, { create: true, strict: true });
  try {
    sqlite.run("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    const db = drizzle(sqlite);
    migrate(db, { migrationsFolder: join(import.meta.dir, "migrations") });
    return db;
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
