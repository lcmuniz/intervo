import { and, eq, inArray, max } from "drizzle-orm";
import type { Conexao } from "@/db";
import { eventosDoChamado, projetos } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { type Contexto, ErroDeNegocio } from "./contexto";
import type { StatusDoChamado } from "./derivacao";
import { exigirTimeEmProjetoAtivo } from "./itens";

/** Dias sem mudança de status até o Chamado ser destacado. Recebido e Aberto contam como entrada. */
export type LimitesDeParado = { entrada: number; homologacao: number };

export const LIMITE_MAXIMO_DE_PARADO_EM_DIAS = 365;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Há quantos dias inteiros o Chamado está parado, ou null se não está. Só Recebido,
 * Aberto e Em homologação podem ficar parados: nos demais o andamento é do Time ou
 * o Chamado já terminou. Parado é passar do limite, não chegar nele.
 */
export function diasParado(
  status: StatusDoChamado,
  desde: Date | undefined,
  limites: LimitesDeParado,
  agora: Date,
) {
  const limite =
    status === "recebido" || status === "aberto"
      ? limites.entrada
      : status === "em_homologacao"
        ? limites.homologacao
        : null;
  if (limite === null || !desde) return null;
  const decorrido = agora.getTime() - desde.getTime();
  return decorrido > limite * UM_DIA_MS ? Math.floor(decorrido / UM_DIA_MS) : null;
}

/** Instante da última mudança de status de cada Chamado; a abertura conta como a primeira. */
export async function carregarUltimaMudancaDeStatus(conexao: Conexao, chamadoIds: string[]) {
  const resultado = new Map<string, Date>();
  if (!chamadoIds.length) return resultado;
  const linhas = await conexao
    .select({ chamadoId: eventosDoChamado.chamadoId, em: max(eventosDoChamado.em) })
    .from(eventosDoChamado)
    .where(and(inArray(eventosDoChamado.chamadoId, chamadoIds), eq(eventosDoChamado.tipo, "status")))
    .groupBy(eventosDoChamado.chamadoId);
  for (const { chamadoId, em } of linhas) if (em) resultado.set(chamadoId, em);
  return resultado;
}

/** Só Administrador e Gerente do Projeto mudam os limites, como a cadência das Sprints. */
export async function configurarLimitesDeParado(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  limites: LimitesDeParado,
) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  for (const valor of [limites.entrada, limites.homologacao]) {
    if (!Number.isInteger(valor) || valor < 1 || valor > LIMITE_MAXIMO_DE_PARADO_EM_DIAS) {
      throw new ErroDeNegocio(
        `Os limites de Chamado parado devem ser números inteiros de 1 a ${LIMITE_MAXIMO_DE_PARADO_EM_DIAS} dias.`,
      );
    }
  }
  await ctx.db
    .update(projetos)
    .set({ diasAteParadoNaEntrada: limites.entrada, diasAteParadoNaHomologacao: limites.homologacao })
    .where(eq(projetos.id, projetoId));
}
