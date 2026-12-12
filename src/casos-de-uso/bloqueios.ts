import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Conexao } from "@/db";
import { bloqueios, itens, projetos } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { codigoDoItem } from "./integracao-git";
import { exigirAcessoAoItem, exigirTimeEmProjetoAtivo, ITEM_CANCELADO } from "./itens";

/**
 * Marca o Item como bloqueado pelo Item de número `numero` do mesmo Projeto.
 * Recusa a si mesmo, bloqueador já encerrado e qualquer ciclo, direto ou indireto.
 */
export async function adicionarBloqueio(ctx: Contexto, ator: Usuario, itemId: string, numero: number) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (item.canceladoEm) throw new ErroDeNegocio(ITEM_CANCELADO);
  if (!Number.isSafeInteger(numero) || numero < 1 || numero > 2_147_483_647) {
    throw new ErroDeNegocio("Informe o número do Item, como I-12.");
  }
  await ctx.db.transaction(async (tx) => {
    // a trava do Projeto serializa as verificações de ciclo
    await tx.select({ id: projetos.id }).from(projetos).where(eq(projetos.id, item.projetoId)).for("update");
    const [bloqueador] = await tx
      .select({ id: itens.id, status: itens.status, canceladoEm: itens.canceladoEm })
      .from(itens)
      .where(and(eq(itens.projetoId, item.projetoId), eq(itens.numero, numero)));
    if (!bloqueador) throw new NaoEncontrado("Item");
    if (bloqueador.id === itemId) throw new ErroDeNegocio("Um Item não pode bloquear a si mesmo.");
    if (bloqueador.canceladoEm || bloqueador.status === "concluido") {
      throw new ErroDeNegocio(`${codigoDoItem(numero)} já está encerrado e não bloqueia nada.`);
    }

    // ciclo: o bloqueador já espera, direta ou indiretamente, por este Item
    const doProjeto = await tx
      .select({ itemId: bloqueios.itemId, bloqueadoPorId: bloqueios.bloqueadoPorId })
      .from(bloqueios)
      .innerJoin(itens, eq(itens.id, bloqueios.itemId))
      .where(eq(itens.projetoId, item.projetoId));
    const visitados = new Set<string>();
    const pendentes = [bloqueador.id];
    while (pendentes.length) {
      const atual = pendentes.pop()!;
      if (atual === itemId) {
        throw new ErroDeNegocio(`${codigoDoItem(numero)} já depende deste Item: o bloqueio formaria um ciclo.`);
      }
      if (visitados.has(atual)) continue;
      visitados.add(atual);
      for (const b of doProjeto) if (b.itemId === atual) pendentes.push(b.bloqueadoPorId);
    }

    await tx
      .insert(bloqueios)
      .values({ itemId, bloqueadoPorId: bloqueador.id, criadoEm: ctx.agora() })
      .onConflictDoNothing();
  });
}

export async function removerBloqueio(ctx: Contexto, ator: Usuario, itemId: string, bloqueadoPorId: string) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (!ehId(bloqueadoPorId)) return;
  await ctx.db
    .delete(bloqueios)
    .where(and(eq(bloqueios.itemId, itemId), eq(bloqueios.bloqueadoPorId, bloqueadoPorId)));
}

const bloqueador = alias(itens, "bloqueador");

/** Números dos bloqueadores ainda não concluídos nem cancelados de cada Item. Itens sem bloqueio ficam fora do mapa. */
export async function bloqueadoresPendentes(conexao: Conexao, itemIds: string[]) {
  const mapa = new Map<string, number[]>();
  if (!itemIds.length) return mapa;
  const linhas = await conexao
    .select({ itemId: bloqueios.itemId, numero: bloqueador.numero })
    .from(bloqueios)
    .innerJoin(bloqueador, eq(bloqueador.id, bloqueios.bloqueadoPorId))
    .where(
      and(
        inArray(bloqueios.itemId, itemIds),
        ne(bloqueador.status, "concluido"),
        isNull(bloqueador.canceladoEm),
      ),
    )
    .orderBy(asc(bloqueador.numero));
  for (const { itemId, numero } of linhas) mapa.set(itemId, [...(mapa.get(itemId) ?? []), numero]);
  return mapa;
}

/** Todos os bloqueadores do Item, encerrados inclusive, para a página dele. */
export async function listarBloqueadores(conexao: Conexao, itemId: string) {
  const linhas = await conexao
    .select({
      id: bloqueador.id,
      numero: bloqueador.numero,
      titulo: bloqueador.titulo,
      status: bloqueador.status,
      canceladoEm: bloqueador.canceladoEm,
    })
    .from(bloqueios)
    .innerJoin(bloqueador, eq(bloqueador.id, bloqueios.bloqueadoPorId))
    .where(eq(bloqueios.itemId, itemId))
    .orderBy(asc(bloqueador.numero));
  return linhas.map(({ canceladoEm, ...linha }) => ({
    ...linha,
    cancelado: canceladoEm !== null,
    pendente: canceladoEm === null && linha.status !== "concluido",
  }));
}

/** O texto do selo: "Bloqueado por I-12, I-13". */
export const textoDoBloqueio = (numeros: number[]) => `Bloqueado por ${numeros.map(codigoDoItem).join(", ")}`;
