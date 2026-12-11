import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import * as esquema from "./esquema";

export function criarDb(url: string) {
  return drizzle(url, { schema: esquema });
}

export type Db = ReturnType<typeof criarDb>;

export function migrar(db: Db) {
  return migrate(db, { migrationsFolder: "./drizzle" });
}
