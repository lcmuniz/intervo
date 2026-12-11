import "server-only";
import type { Contexto } from "@/casos-de-uso/contexto";
import { criarDb, type Db } from "@/db";

// Em desenvolvimento o módulo é recarregado a cada alteração; guardar no global evita abrir um pool por recarga.
const guardado = globalThis as { intervoDb?: Db };

export function contexto(): Contexto {
  guardado.intervoDb ??= criarDb(process.env.DATABASE_URL!);
  return { db: guardado.intervoDb, agora: () => new Date() };
}
