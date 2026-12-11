import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import type { Contexto, Mensagem } from "../src/casos-de-uso/contexto";
import { criarDb } from "../src/db";
import { urlTeste } from "./url";

const INICIO = "2026-01-05T12:00:00Z";

/**
 * Contexto de teste com PostgreSQL real. Antes de cada teste esvazia todas as
 * tabelas e a caixa de e-mails, e deixa o relógio sob controle do teste.
 */
export function contextoDeTeste() {
  const db = criarDb(urlTeste);
  let instante = new Date(INICIO);
  const enviados: Mensagem[] = [];

  beforeEach(async () => {
    instante = new Date(INICIO);
    enviados.length = 0;
    await db.execute(sql`
      DO $$ DECLARE t text; BEGIN
        FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
          EXECUTE format('TRUNCATE TABLE %I CASCADE', t);
        END LOOP;
      END $$;
    `);
  });
  afterAll(() => db.$client.end());

  const ctx: Contexto = {
    db,
    agora: () => instante,
    correio: {
      async enviar(mensagem) {
        enviados.push(mensagem);
      },
    },
    urlBase: "https://intervo.teste",
  };
  return {
    ctx,
    /** E-mails enviados no teste atual, do mais antigo ao mais novo. */
    enviados,
    avancarHoras(horas: number) {
      instante = new Date(instante.getTime() + horas * 60 * 60 * 1000);
    },
    avancarDias(dias: number) {
      instante = new Date(instante.getTime() + dias * 24 * 60 * 60 * 1000);
    },
  };
}
