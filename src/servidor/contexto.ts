import "server-only";
import type { Contexto } from "@/casos-de-uso/contexto";
import { criarDb, type Db } from "@/db";

// Em desenvolvimento o módulo é recarregado a cada alteração; guardar no global evita abrir um pool por recarga.
const global = globalThis as { intervoDb?: Db };

export function contexto(): Contexto {
  global.intervoDb ??= criarDb(process.env.DATABASE_URL!);
  return { db: global.intervoDb, agora: () => new Date() };
}
