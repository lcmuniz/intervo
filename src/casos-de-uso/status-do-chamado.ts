import { asc, eq, inArray } from "drizzle-orm";
import type { Conexao } from "@/db";
import { chamados, itens, sprints } from "@/db/esquema";
import type { Usuario } from "./acesso";
import type { Contexto } from "./contexto";
import { derivarStatus, type ItemParaDerivacao, type StatusEPrevisao } from "./derivacao";
import { registrarMudancaDeStatus } from "./linha-do-tempo";
import { type MudancaDeStatus, notificarMudancaDeStatus } from "./notificacoes";

/** Lê do banco o que a derivação precisa e a aplica a cada Chamado pedido. */
export async function carregarStatus(conexao: Conexao, chamadoIds: string[]) {
  const resultado = new Map<string, StatusEPrevisao>();
  if (!chamadoIds.length) return resultado;

  const manuais = await conexao
    .select({ id: chamados.id, situacao: chamados.situacao })
    .from(chamados)
    .where(inArray(chamados.id, chamadoIds));
  const linhas = await conexao
    .select({
      chamadoId: itens.chamadoId,
      status: itens.status,
      canceladoEm: itens.canceladoEm,
      fimDaSprint: sprints.fim,
    })
    .from(itens)
    .leftJoin(sprints, eq(sprints.id, itens.sprintId))
    .where(inArray(itens.chamadoId, chamadoIds));

  const itensPorChamado = new Map<string, ItemParaDerivacao[]>();
  for (const { chamadoId, canceladoEm, ...item } of linhas) {
    const lista = itensPorChamado.get(chamadoId!) ?? [];
    lista.push({ ...item, cancelado: canceladoEm !== null });
    itensPorChamado.set(chamadoId!, lista);
  }
  for (const { id, situacao } of manuais) {
    resultado.set(id, derivarStatus(situacao, itensPorChamado.get(id) ?? []));
  }
  return resultado;
}

/**
 * Executa, em uma transação, uma operação que pode mudar o status calculado dos
 * Chamados dados, e registra na Linha do tempo cada mudança que ela causar.
 * Todo caso de uso que pode mudar o status calculado passa por aqui (ADR 0001).
 */
// shortcut: quem chama lê o Chamado do Item antes de abrir a transação; se outro usuário trocar o Chamado
// desse Item no mesmo instante, a mudança de status do Chamado novo fica sem registro na Linha do tempo.
// Se isso aparecer na prática, travar a linha do Item e reler o Chamado aqui dentro.
export async function comRecalculo<T>(
  ctx: Contexto,
  ator: Usuario,
  chamadoIds: (string | null | undefined)[],
  operacao: (tx: Conexao) => Promise<T>,
  /** Texto que acompanha os eventos de mudança de status, como "Reabertura". */
  detalhe?: string,
): Promise<T> {
  const ids = [...new Set(chamadoIds.filter((id): id is string => Boolean(id)))];

  const mudancas: MudancaDeStatus[] = [];
  const resultado = await ctx.db.transaction(async (tx) => {
    // trava os Chamados, sempre na mesma ordem: duas operações sobre o mesmo Chamado
    // não comparam o antes e o depois uma por cima da outra
    if (ids.length) {
      await tx
        .select({ id: chamados.id })
        .from(chamados)
        .where(inArray(chamados.id, ids))
        .orderBy(asc(chamados.id))
        .for("update");
    }
    const antes = await carregarStatus(tx, ids);
    const resultado = await operacao(tx);
    const depois = await carregarStatus(tx, ids);

    for (const id of ids) {
      const anterior = antes.get(id);
      const novo = depois.get(id);
      if (anterior && novo && anterior.status !== novo.status) {
        const mudanca = {
          chamadoId: id,
          statusAnterior: anterior.status,
          statusNovo: novo.status,
          detalhe,
        };
        await registrarMudancaDeStatus(tx, ctx, ator, mudanca);
        mudancas.push(mudanca);
      }
    }
    return resultado;
  });
  // só depois de a transação fechar: se ela for desfeita, ninguém recebe e-mail de algo que não aconteceu
  for (const mudanca of mudancas) await notificarMudancaDeStatus(ctx, mudanca);
  return resultado;
}
