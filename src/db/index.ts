import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import * as esquema from "./esquema";

export function criarDb(url: string) {
  return drizzle(url, { schema: esquema });
}

export type Db = ReturnType<typeof criarDb>;

/** O banco ou uma transação aberta nele: o que uma função precisa para ler e gravar. */
export type Conexao = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

export function migrar(db: Db) {
  return migrate(db, { migrationsFolder: "./drizzle" });
}
