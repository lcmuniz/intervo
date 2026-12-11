import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import type { Contexto } from "../src/casos-de-uso/contexto";
import { criarDb } from "../src/db";
import { urlTeste } from "./url";

/**
 * Contexto de teste com PostgreSQL real. Esvazia todas as tabelas antes de
 * cada teste e deixa o relógio sob controle do teste.
 */
export function contextoDeTeste() {
  const db = criarDb(urlTeste);
  let instante = new Date("2026-01-05T12:00:00Z");

  beforeEach(async () => {
    instante = new Date("2026-01-05T12:00:00Z");
    await db.execute(sql`
      DO $$ DECLARE t text; BEGIN
        FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
          EXECUTE format('TRUNCATE TABLE %I CASCADE', t);
        END LOOP;
      END $$;
    `);
  });
  afterAll(() => db.$client.end());

  const ctx: Contexto = { db, agora: () => instante };
  return {
    ctx,
    avancarDias(dias: number) {
      instante = new Date(instante.getTime() + dias * 24 * 60 * 60 * 1000);
    },
  };
}
