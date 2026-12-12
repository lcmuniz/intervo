import { and, count, eq, gt, lt } from "drizzle-orm";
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
};

// maior janela em uso, com folga: tentativas mais antigas não contam para nada e são apagadas
const RETENCAO_MS = 24 * HORA;

export const limites = (ctx: Contexto) => ctx.limitesDeTentativas ?? LIMITES_PADRAO;

/** Verdadeiro quando a chave já atingiu o máximo de tentativas dentro da janela (deslizante). */
export async function excedeu(ctx: Contexto, chave: string, limite: Limite) {
  const desde = new Date(ctx.agora().getTime() - limite.janelaMs);
  const [{ total }] = await ctx.db
    .select({ total: count() })
    .from(tentativas)
    .where(and(eq(tentativas.chave, chave), gt(tentativas.em, desde)));
  return total >= limite.maximo;
}

export async function registrarTentativa(ctx: Contexto, ...chaves: string[]) {
  if (!chaves.length) return;
  const agora = ctx.agora();
  await ctx.db.insert(tentativas).values(chaves.map((chave) => ({ chave, em: agora })));
  // limpeza oportunista, sem job agendado
  await ctx.db.delete(tentativas).where(lt(tentativas.em, new Date(agora.getTime() - RETENCAO_MS)));
}

export async function zerarTentativas(ctx: Contexto, chave: string) {
  await ctx.db.delete(tentativas).where(eq(tentativas.chave, chave));
}
