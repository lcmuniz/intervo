import { and, count, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { tentativas } from "@/db/esquema";
import type { Contexto, Limite, LimitesDeTentativas } from "./contexto";

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;

export const LIMITES_PADRAO: LimitesDeTentativas = {
  loginPorUsuario: { maximo: 5, janelaMs: 15 * MINUTO },
  loginPorOrigem: { maximo: 20, janelaMs: 15 * MINUTO },
  redefinicaoPorUsuario: { maximo: 3, janelaMs: HORA },
  redefinicaoPorOrigem: { maximo: 10, janelaMs: HORA },
  chamadoExternoPorEmail: { maximo: 3, janelaMs: HORA },
  chamadoExternoPorOrigem: { maximo: 5, janelaMs: HORA },
  apiPorToken: { maximo: 120, janelaMs: MINUTO },
};

// maior janela em uso, com folga: tentativas mais antigas não contam para nada e são apagadas
const RETENCAO_MS = 24 * HORA;

export const limites = (ctx: Contexto) => ctx.limitesDeTentativas ?? LIMITES_PADRAO;

/**
 * Reserva uma tentativa em cada chave, de uma vez: se alguma já atingiu o máximo dentro da janela
 * (deslizante), não reserva nada e devolve null. Contar e gravar acontecem sob uma trava por chave,
 * então requisições simultâneas não passam juntas do limite. Devolve os ids reservados, para quem
 * quiser devolvê-los quando a tentativa der certo.
 */
export async function reservarTentativas(ctx: Contexto, pedidos: { chave: string; limite: Limite }[]) {
  const agora = ctx.agora();
  const ordenados = [...pedidos].sort((a, b) => a.chave.localeCompare(b.chave));
  const reservados = await ctx.db.transaction(async (tx) => {
    // a mesma ordem em todo lugar evita impasse entre duas requisições com as mesmas chaves
    for (const { chave } of ordenados) await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${chave}))`);
    for (const { chave, limite } of ordenados) {
      const [{ total }] = await tx
        .select({ total: count() })
        .from(tentativas)
        .where(and(eq(tentativas.chave, chave), gt(tentativas.em, new Date(agora.getTime() - limite.janelaMs))));
      if (total >= limite.maximo) return null;
    }
    const linhas = await tx
      .insert(tentativas)
      .values(ordenados.map(({ chave }) => ({ chave, em: agora })))
      .returning({ id: tentativas.id });
    return linhas.map((linha) => linha.id);
  });
  // limpeza oportunista, sem job agendado
  await ctx.db.delete(tentativas).where(lt(tentativas.em, new Date(agora.getTime() - RETENCAO_MS)));
  return reservados;
}

/** Desfaz uma reserva: a tentativa deu certo e não deve contar contra o limite. */
export async function devolverTentativas(ctx: Contexto, ids: number[]) {
  if (ids.length) await ctx.db.delete(tentativas).where(inArray(tentativas.id, ids));
}

export async function zerarTentativas(ctx: Contexto, chave: string) {
  await ctx.db.delete(tentativas).where(eq(tentativas.chave, chave));
}
