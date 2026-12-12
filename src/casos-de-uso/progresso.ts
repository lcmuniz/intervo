import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { chamados, itens, sprints } from "@/db/esquema";
import type { Usuario } from "./acesso";
import type { Contexto } from "./contexto";
import { exigirAcessoAoProjeto } from "./projetos";
import { carregarStatus } from "./status-do-chamado";

/** Percentual inteiro que só mostra 100 quando tudo terminou e só mostra 0 quando nada terminou. */
export function percentual(feitos: number, total: number) {
  if (total === 0 || feitos === 0) return 0;
  if (feitos === total) return 100;
  return Math.min(99, Math.max(1, Math.floor((100 * feitos) / total)));
}

/**
 * O que o negócio acompanha das Sprints do Projeto: a ativa, com o Progresso da
 * sprint e os Chamados contemplados, e as encerradas, com os Chamados que
 * tiveram Itens concluídos nelas. Sprints só planejadas não aparecem.
 *
 * Daqui não sai nada sobre Itens além do percentual: nem títulos, nem contagens.
 * Itens sem Chamado entram no Progresso e em mais nenhum lugar.
 */
export async function obterProgressoDasSprints(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirAcessoAoProjeto(ctx, ator, projetoId);

  const lista = await ctx.db
    .select({
      id: sprints.id,
      nome: sprints.nome,
      inicio: sprints.inicio,
      fim: sprints.fim,
      situacao: sprints.situacao,
      entregues: sprints.entregues,
    })
    .from(sprints)
    .where(and(eq(sprints.projetoId, projetoId), inArray(sprints.situacao, ["ativa", "encerrada"])))
    .orderBy(asc(sprints.fim));
  if (!lista.length) return { ativa: null, encerradas: [] };

  // Itens não cancelados dessas Sprints. Numa encerrada só restam os concluídos: os demais voltaram ao Backlog.
  const linhas = await ctx.db
    .select({
      sprintId: itens.sprintId,
      status: itens.status,
      chamadoId: itens.chamadoId,
    })
    .from(itens)
    .where(
      and(
        inArray(
          itens.sprintId,
          lista.map((sprint) => sprint.id),
        ),
        isNull(itens.canceladoEm),
      ),
    );

  const idsDosChamados = [...new Set(linhas.map((linha) => linha.chamadoId).filter((id) => id !== null))];
  const titulos = idsDosChamados.length
    ? await ctx.db
        .select({ id: chamados.id, numero: chamados.numero, titulo: chamados.titulo, abertoEm: chamados.abertoEm })
        .from(chamados)
        .where(inArray(chamados.id, idsDosChamados))
        .orderBy(asc(chamados.abertoEm), asc(chamados.numero))
    : [];
  const calculados = await carregarStatus(ctx.db, idsDosChamados);

  const resumo = (sprint: (typeof lista)[number]) => {
    const daSprint = linhas.filter((linha) => linha.sprintId === sprint.id);
    const concluidos = daSprint.filter((linha) => linha.status === "concluido");
    // numa Sprint encerrada, o que conta é o que foi concluído nela
    const contemplados = new Set(
      (sprint.situacao === "encerrada" ? concluidos : daSprint).map((linha) => linha.chamadoId),
    );
    return {
      nome: sprint.nome,
      inicio: sprint.inicio,
      fim: sprint.fim,
      progresso: percentual(concluidos.length, daSprint.length),
      chamados: titulos
        .filter((chamado) => contemplados.has(chamado.id))
        .map(({ id, numero, titulo }) => ({ id, numero, titulo, status: calculados.get(id)!.status })),
    };
  };

  const ativa = lista.find((sprint) => sprint.situacao === "ativa");
  return {
    ativa: ativa ? resumo(ativa) : null,
    // numa Sprint encerrada o percentual seria sempre 100: só os concluídos ficaram nela
    encerradas: lista
      .filter((sprint) => sprint.situacao === "encerrada")
      .reverse()
      .map((sprint) => {
        const { nome, inicio, fim, chamados } = resumo(sprint);
        return { nome, inicio, fim, chamados, entregues: sprint.entregues };
      }),
  };
}
