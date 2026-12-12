import { and, asc, eq, inArray, isNull, max } from "drizzle-orm";
import { epicos, itens, projetos, type StatusDoItem } from "@/db/esquema";
import { type Usuario } from "./acesso";
import { TAMANHO_MAXIMO_DA_DESCRICAO, TAMANHO_MAXIMO_DO_TITULO } from "./chamados";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { exigirTimeEmProjetoAtivo, exigirTimeNoProjeto } from "./itens";
import { percentual } from "./progresso";

export const codigoDoEpico = (numero: number) => `E-${numero}`;

type ItemDoEpico = { pontos: number | null; status: StatusDoItem };

/**
 * Pontos concluídos sobre o total; sem nenhum ponto estimado, Itens concluídos sobre o total.
 * Itens cancelados não entram: quem chama já os deixa de fora.
 */
export function progressoDoEpico(lista: ItemDoEpico[]) {
  const totalDePontos = lista.reduce((soma, item) => soma + (item.pontos ?? 0), 0);
  const porPontos = totalDePontos > 0;
  const peso = (item: ItemDoEpico) => (porPontos ? (item.pontos ?? 0) : 1);
  const concluidos = lista
    .filter((item) => item.status === "concluido")
    .reduce((soma, item) => soma + peso(item), 0);
  const total = porPontos ? totalDePontos : lista.length;
  return {
    unidade: porPontos ? ("pontos" as const) : ("itens" as const),
    concluidos,
    total,
    percentual: percentual(concluidos, total),
  };
}

function validarEpico(dados: { titulo: string; descricao: string }) {
  const titulo = dados.titulo.replace(/\s+/g, " ").trim();
  const descricao = dados.descricao.trim();
  if (!titulo) throw new ErroDeNegocio("Informe o título.");
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    throw new ErroDeNegocio(`O título pode ter no máximo ${TAMANHO_MAXIMO_DO_TITULO} caracteres.`);
  }
  if (descricao.length > TAMANHO_MAXIMO_DA_DESCRICAO) {
    throw new ErroDeNegocio(`A descrição pode ter no máximo ${TAMANHO_MAXIMO_DA_DESCRICAO} caracteres.`);
  }
  return { titulo, descricao };
}

async function exigirEpico(ctx: Contexto, ator: Usuario, epicoId: string) {
  if (!ehId(epicoId)) throw new AcessoNegado();
  const [epico] = await ctx.db.select().from(epicos).where(eq(epicos.id, epicoId));
  if (!epico) throw new AcessoNegado();
  await exigirTimeNoProjeto(ctx, ator, epico.projetoId);
  return epico;
}

/** Qualquer pessoa do Time cria Épicos, como cria Itens. */
export async function criarEpico(
  ctx: Contexto,
  ator: Usuario,
  dados: { projetoId: string; titulo: string; descricao: string },
) {
  await exigirTimeEmProjetoAtivo(ctx, ator, dados.projetoId);
  const valores = validarEpico(dados);
  return ctx.db.transaction(async (tx) => {
    // a trava do Projeto serializa a numeração
    await tx.select({ id: projetos.id }).from(projetos).where(eq(projetos.id, dados.projetoId)).for("update");
    const [{ ultimo }] = await tx
      .select({ ultimo: max(epicos.numero) })
      .from(epicos)
      .where(eq(epicos.projetoId, dados.projetoId));
    const [epico] = await tx
      .insert(epicos)
      .values({ ...valores, projetoId: dados.projetoId, numero: (ultimo ?? 0) + 1, criadoEm: ctx.agora() })
      .returning({ id: epicos.id, numero: epicos.numero });
    return epico;
  });
}

export async function editarEpico(
  ctx: Contexto,
  ator: Usuario,
  epicoId: string,
  dados: { titulo: string; descricao: string },
) {
  const epico = await exigirEpico(ctx, ator, epicoId);
  await exigirTimeEmProjetoAtivo(ctx, ator, epico.projetoId);
  await ctx.db.update(epicos).set(validarEpico(dados)).where(eq(epicos.id, epicoId));
}

/** Encerrado, o Épico não recebe Itens novos; os que já tem continuam nele. Reabrir desfaz. */
export async function encerrarEpico(ctx: Contexto, ator: Usuario, epicoId: string, encerrar = true) {
  const epico = await exigirEpico(ctx, ator, epicoId);
  await exigirTimeEmProjetoAtivo(ctx, ator, epico.projetoId);
  await ctx.db
    .update(epicos)
    .set({ encerradoEm: encerrar ? ctx.agora() : null })
    .where(eq(epicos.id, epicoId));
}

/** Itens não cancelados dos Épicos, para o progresso. */
async function itensDosEpicos(ctx: Contexto, ids: string[]) {
  if (!ids.length) return [];
  return ctx.db
    .select({ epicoId: itens.epicoId, pontos: itens.pontos, status: itens.status })
    .from(itens)
    .where(and(inArray(itens.epicoId, ids), isNull(itens.canceladoEm)));
}

/** Resumo de Épicos com o progresso de cada um. */
async function comProgresso<T extends { id: string; encerradoEm: Date | null }>(ctx: Contexto, lista: T[]) {
  const doEpico = await itensDosEpicos(
    ctx,
    lista.map((epico) => epico.id),
  );
  return lista.map(({ encerradoEm, ...epico }) => ({
    ...epico,
    encerrado: encerradoEm !== null,
    progresso: progressoDoEpico(doEpico.filter((item) => item.epicoId === epico.id)),
  }));
}

/** Os Épicos do Projeto, abertos primeiro, cada grupo do mais novo ao mais antigo. */
export async function listarEpicos(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const lista = await ctx.db
    .select({ id: epicos.id, numero: epicos.numero, titulo: epicos.titulo, encerradoEm: epicos.encerradoEm })
    .from(epicos)
    .where(eq(epicos.projetoId, projetoId))
    .orderBy(asc(epicos.numero));
  const resumos = await comProgresso(ctx, lista);
  return [...resumos.filter((e) => !e.encerrado), ...resumos.filter((e) => e.encerrado)];
}

/** O Épico com seus Itens não cancelados, na Ordem do Backlog. */
export async function obterEpico(ctx: Contexto, ator: Usuario, epicoId: string) {
  const epico = await exigirEpico(ctx, ator, epicoId);
  const lista = await ctx.db
    .select({
      id: itens.id,
      numero: itens.numero,
      titulo: itens.titulo,
      tipo: itens.tipo,
      status: itens.status,
      pontos: itens.pontos,
    })
    .from(itens)
    .where(and(eq(itens.epicoId, epicoId), isNull(itens.canceladoEm)))
    .orderBy(asc(itens.ordem));
  return {
    id: epico.id,
    projetoId: epico.projetoId,
    numero: epico.numero,
    titulo: epico.titulo,
    descricao: epico.descricao,
    encerrado: epico.encerradoEm !== null,
    itens: lista,
    progresso: progressoDoEpico(lista),
  };
}

/** Os Épicos dos Itens de um Chamado, com progresso: o que o negócio vê dos Épicos. Sem Itens nem títulos de Itens. */
export async function epicosDoChamado(ctx: Contexto, chamadoId: string) {
  const lista = await ctx.db
    .selectDistinct({
      id: epicos.id,
      numero: epicos.numero,
      titulo: epicos.titulo,
      encerradoEm: epicos.encerradoEm,
    })
    .from(itens)
    .innerJoin(epicos, eq(epicos.id, itens.epicoId))
    .where(and(eq(itens.chamadoId, chamadoId), isNull(itens.canceladoEm)))
    .orderBy(asc(epicos.numero));
  return comProgresso(ctx, lista);
}
