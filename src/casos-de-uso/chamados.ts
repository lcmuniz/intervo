import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import type { Conexao } from "@/db";
import {
  chamados,
  eventosDoChamado,
  itens,
  tipoDeChamado,
  type TipoDeChamado,
  urgencia,
  type Urgencia,
  usuarios,
} from "@/db/esquema";
import { ehDoTime, type Usuario } from "./acesso";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { exigirAcessoAoProjeto } from "./projetos";

export const TAMANHO_MAXIMO_DO_TITULO = 200;
export const TAMANHO_MAXIMO_DA_DESCRICAO = 20_000;
const TAMANHO_MAXIMO_DA_BUSCA = 200;

// Por enquanto o Status do chamado é só a parte manual; os derivados dos Itens chegam com as Sprints (ADR 0001).
export type StatusDoChamado = (typeof chamados.situacao.enumValues)[number];

/** Um evento é de status (com `statusNovo`) ou de vínculo com Item (com `item`, o título dele). */
export type EventoDaLinhaDoTempo = {
  tipo: (typeof eventosDoChamado.tipo.enumValues)[number];
  em: Date;
  autor: string;
  statusAnterior: StatusDoChamado | null;
  statusNovo: StatusDoChamado | null;
  detalhe: string | null;
  item: string | null;
};

type Conteudo = { titulo: string; descricao: string; urgencia: Urgencia };

/** Valida e limpa o que o Solicitante escreve, na abertura e na edição. */
function validarConteudo(dados: Conteudo): Conteudo {
  const titulo = dados.titulo.trim();
  const descricao = dados.descricao.trim();
  if (!titulo) throw new ErroDeNegocio("Informe o título.");
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    throw new ErroDeNegocio(
      `O título pode ter no máximo ${TAMANHO_MAXIMO_DO_TITULO} caracteres.`,
    );
  }
  if (!descricao) throw new ErroDeNegocio("Informe a descrição.");
  if (descricao.length > TAMANHO_MAXIMO_DA_DESCRICAO) {
    throw new ErroDeNegocio(
      `A descrição pode ter no máximo ${TAMANHO_MAXIMO_DA_DESCRICAO} caracteres.`,
    );
  }
  if (!urgencia.enumValues.includes(dados.urgencia)) {
    throw new ErroDeNegocio("Escolha a Urgência.");
  }
  return { titulo, descricao, urgencia: dados.urgencia };
}

export async function abrirChamado(
  ctx: Contexto,
  ator: Usuario,
  dados: Conteudo & { projetoId: string; tipo: TipoDeChamado },
) {
  if (ator.papel !== "negocio") throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, dados.projetoId);
  const conteudo = validarConteudo(dados);
  if (!tipoDeChamado.enumValues.includes(dados.tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do Chamado.");
  }

  return ctx.db.transaction(async (tx) => {
    const [chamado] = await tx
      .insert(chamados)
      .values({
        ...conteudo,
        tipo: dados.tipo,
        projetoId: dados.projetoId,
        solicitanteId: ator.id,
        abertoEm: ctx.agora(),
      })
      .returning({ id: chamados.id });
    await registrarMudancaDeStatus(tx, ctx, ator, {
      chamadoId: chamado.id,
      statusAnterior: null,
      statusNovo: "aberto",
    });
    return chamado;
  });
}

/** Acrescenta um evento à Linha do tempo. Chame na mesma transação que mudou o status. */
export async function registrarMudancaDeStatus(
  conexao: Conexao,
  ctx: Contexto,
  autor: Usuario,
  mudanca: {
    chamadoId: string;
    statusAnterior: StatusDoChamado | null;
    statusNovo: StatusDoChamado;
    detalhe?: string;
  },
) {
  await conexao.insert(eventosDoChamado).values({ ...mudanca, autorId: autor.id, em: ctx.agora() });
}

/** Devolve o Chamado se o ator alcança o Projeto dele; AcessoNegado caso contrário, exista ele ou não. */
export async function exigirAcessoAoChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  if (!ehId(chamadoId)) throw new AcessoNegado();
  const [chamado] = await ctx.db.select().from(chamados).where(eq(chamados.id, chamadoId));
  if (!chamado) throw new AcessoNegado();
  const projeto = await exigirAcessoAoProjeto(ctx, ator, chamado.projetoId);
  return { ...chamado, projetoArquivado: projeto.arquivadoEm !== null };
}

const podeEditar = (ator: Usuario, chamado: { solicitanteId: string; situacao: string }) =>
  chamado.solicitanteId === ator.id && chamado.situacao === "aberto";

/** Acrescenta à Linha do tempo que um Item entrou no Chamado ou saiu dele. Chame na mesma transação. */
export async function registrarVinculoComItem(
  conexao: Conexao,
  ctx: Contexto,
  autor: Usuario,
  vinculo: {
    chamadoId: string;
    itemId: string;
    tipo: "item_vinculado" | "item_desvinculado";
    /** Gravado no evento: depois de desvinculado, o Item deixa de ser assunto do negócio, e o que ele virar não aparece aqui. */
    tituloDoItem: string;
  },
) {
  const { tituloDoItem, ...evento } = vinculo;
  await conexao
    .insert(eventosDoChamado)
    .values({ ...evento, detalhe: tituloDoItem, autorId: autor.id, em: ctx.agora() });
}

/** Triagem é do Administrador, sobre Chamado Aberto de Projeto que não foi arquivado. */
export const podeTriar = (
  ator: Usuario,
  chamado: { situacao: string; projetoArquivado: boolean },
) => ator.papel === "administrador" && chamado.situacao === "aberto" && !chamado.projetoArquivado;

export async function obterChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  const [solicitante] = await ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, chamado.solicitanteId));
  const [original] = chamado.duplicadoDeId
    ? await ctx.db
        .select({ id: chamados.id, titulo: chamados.titulo })
        .from(chamados)
        .where(eq(chamados.id, chamado.duplicadoDeId))
    : [];
  const linhaDoTempo = await ctx.db
    .select({
      tipo: eventosDoChamado.tipo,
      em: eventosDoChamado.em,
      autor: usuarios.nome,
      statusAnterior: eventosDoChamado.statusAnterior,
      statusNovo: eventosDoChamado.statusNovo,
      detalhe: eventosDoChamado.detalhe,
    })
    .from(eventosDoChamado)
    .innerJoin(usuarios, eq(usuarios.id, eventosDoChamado.autorId))
    .where(eq(eventosDoChamado.chamadoId, chamado.id))
    .orderBy(asc(eventosDoChamado.sequencia));
  // título e status são o que o negócio vê de um Item; o detalhe fica com o Time
  const itensDoChamado = await ctx.db
    .select({
      id: itens.id,
      titulo: itens.titulo,
      status: itens.status,
      canceladoEm: itens.canceladoEm,
    })
    .from(itens)
    .where(eq(itens.chamadoId, chamado.id))
    .orderBy(asc(itens.ordem), asc(itens.criadoEm));
  return {
    id: chamado.id,
    projetoId: chamado.projetoId,
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    tipo: chamado.tipo,
    urgencia: chamado.urgencia,
    status: chamado.situacao as StatusDoChamado,
    abertoEm: chamado.abertoEm,
    solicitante,
    recusa:
      chamado.situacao === "recusado"
        ? { motivo: chamado.motivoDaRecusa ?? "", duplicadoDe: original ?? null }
        : null,
    // as colunas de status são texto livre, mas só registrarMudancaDeStatus grava nelas.
    // Nos eventos de vínculo, `detalhe` guarda o título que o Item tinha naquele momento.
    linhaDoTempo: linhaDoTempo.map(({ detalhe, ...evento }) =>
      evento.tipo === "status" ? { ...evento, detalhe, item: null } : { ...evento, detalhe: null, item: detalhe },
    ) as EventoDaLinhaDoTempo[],
    itens: itensDoChamado.map(({ canceladoEm, ...item }) => ({
      ...item,
      cancelado: canceladoEm !== null,
    })),
    podeEditar: podeEditar(ator, chamado),
    podeTriar: podeTriar(ator, chamado),
    podeReceberItens:
      ehDoTime(ator.papel) && chamado.situacao === "em_analise" && !chamado.projetoArquivado,
  };
}

/** Só o Solicitante edita, e só enquanto o Chamado está Aberto: depois da Triagem o escopo não muda em silêncio. */
export async function editarChamado(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: Conteudo,
) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (chamado.solicitanteId !== ator.id) throw new AcessoNegado();
  const conteudo = validarConteudo(dados);
  // a condição vai no próprio UPDATE: a Triagem pode acontecer entre a leitura e a gravação
  const gravados = await ctx.db
    .update(chamados)
    .set(conteudo)
    .where(and(eq(chamados.id, chamadoId), eq(chamados.situacao, "aberto")))
    .returning({ id: chamados.id });
  if (!gravados.length) {
    throw new ErroDeNegocio("Este Chamado já passou pela Triagem e não pode mais ser editado.");
  }
}

/** Vem do endereço da página: valores que não existem são ignorados, não recusados. */
export type FiltroDeChamados = { status?: string; tipo?: string; busca?: string };

const umDe = <T extends string>(validos: readonly T[], valor: string | undefined) =>
  validos.find((valido) => valido === valor);

/** Todos os Chamados do Projeto, de qualquer Solicitante, do mais novo ao mais antigo. */
export async function listarChamados(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  filtro: FiltroDeChamados = {},
) {
  await exigirAcessoAoProjeto(ctx, ator, projetoId);
  const status = umDe(chamados.situacao.enumValues, filtro.status);
  const tipo = umDe(tipoDeChamado.enumValues, filtro.tipo);
  const busca = filtro.busca?.trim().slice(0, TAMANHO_MAXIMO_DA_BUSCA);
  // % e _ digitados pelo usuário são texto, não curingas
  const padrao = busca && `%${busca.replace(/[\\%_]/g, "\\$&")}%`;

  return ctx.db
    .select({
      id: chamados.id,
      titulo: chamados.titulo,
      tipo: chamados.tipo,
      urgencia: chamados.urgencia,
      status: chamados.situacao,
      abertoEm: chamados.abertoEm,
      solicitante: usuarios.nome,
    })
    .from(chamados)
    .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
    .where(
      and(
        eq(chamados.projetoId, projetoId),
        status && eq(chamados.situacao, status),
        tipo && eq(chamados.tipo, tipo),
        padrao ? or(ilike(chamados.titulo, padrao), ilike(chamados.descricao, padrao)) : undefined,
      ),
    )
    .orderBy(desc(chamados.abertoEm));
}
