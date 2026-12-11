import "server-only";
import type { Contexto, Correio } from "@/casos-de-uso/contexto";
import { criarDb, type Db } from "@/db";
import { armazenamentoEmDisco, limitesDeAnexo } from "./armazenamento";
import { criarCorreio } from "./correio";

// Em desenvolvimento o módulo é recarregado a cada alteração; guardar no global evita abrir um pool por recarga.
const guardado = globalThis as { intervoDb?: Db; intervoCorreio?: Correio };

export function contexto(): Contexto {
  guardado.intervoDb ??= criarDb(process.env.DATABASE_URL!);
  guardado.intervoCorreio ??= criarCorreio();
  return {
    db: guardado.intervoDb,
    agora: () => new Date(),
    correio: guardado.intervoCorreio,
    urlBase: process.env.APP_URL ?? "http://localhost:3000",
    armazenamento: armazenamentoEmDisco,
    limitesDeAnexo,
  };
}
