import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import {
  chamados,
  eventosDoChamado,
  itens,
  sprints,
  tipoDeChamado,
  type TipoDeChamado,
  urgencia,
  type Urgencia,
  usuarios,
} from "@/db/esquema";
import { ehDoTime, type Usuario } from "./acesso";
import {
  type ArquivoRecebido,
  guardarAnexos,
  listarAnexosDoChamado,
  validarAnexos,
} from "./anexos-armazenados";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { statusDoChamado, type StatusDoChamado } from "./derivacao";
import { registrarMudancaDeStatus } from "./linha-do-tempo";
import { exigirAcessoAoProjeto } from "./projetos";
import { carregarStatus } from "./status-do-chamado";

export type { StatusDoChamado };

export const TAMANHO_MAXIMO_DO_TITULO = 200;
export const TAMANHO_MAXIMO_DA_DESCRICAO = 20_000;
const TAMANHO_MAXIMO_DA_BUSCA = 200;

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
  // título é uma linha só: quebras viram espaço (ele vai para listas e para o assunto de e-mails)
  const titulo = dados.titulo.replace(/\s+/g, " ").trim();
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
  dados: Conteudo & { projetoId: string; tipo: TipoDeChamado; anexos?: ArquivoRecebido[] },
) {
  if (ator.papel !== "negocio") throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, dados.projetoId);
  const conteudo = validarConteudo(dados);
  if (!tipoDeChamado.enumValues.includes(dados.tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do Chamado.");
  }
  const anexos = validarAnexos(ctx, dados.anexos);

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
    await guardarAnexos(tx, ctx, ator, { chamadoId: chamado.id }, anexos);
    return chamado;
  });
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
  // título, status e Sprint são o que o negócio vê de um Item; o resto fica com o Time
  const itensDoChamado = await ctx.db
    .select({
      id: itens.id,
      titulo: itens.titulo,
      status: itens.status,
      sprint: sprints.nome,
      canceladoEm: itens.canceladoEm,
    })
    .from(itens)
    .leftJoin(sprints, eq(sprints.id, itens.sprintId))
    .where(eq(itens.chamadoId, chamado.id))
    .orderBy(asc(itens.ordem), asc(itens.criadoEm));
  const { status, previsao } = (await carregarStatus(ctx.db, [chamado.id])).get(chamado.id)!;
  return {
    id: chamado.id,
    projetoId: chamado.projetoId,
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    tipo: chamado.tipo,
    urgencia: chamado.urgencia,
    status,
    /** Fim da Sprint mais distante dos Itens que faltam, como AAAA-MM-DD; null é "sem previsão". */
    previsao,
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
    /** Arquivos enviados na abertura. Os de comentários vêm com os comentários. */
    anexos: await listarAnexosDoChamado(ctx.db, chamado.id),
    itens: itensDoChamado.map(({ canceladoEm, ...item }) => ({
      ...item,
      cancelado: canceladoEm !== null,
    })),
    podeEditar: podeEditar(ator, chamado),
    podeTriar: podeTriar(ator, chamado),
    podeReabrir:
      ator.papel === "administrador" &&
      (status === "concluido" || status === "recusado") &&
      !chamado.projetoArquivado,
    // Chamado Concluído só volta a receber Itens pela Reabertura
    podeReceberItens:
      ehDoTime(ator.papel) &&
      chamado.situacao === "em_analise" &&
      status !== "concluido" &&
      !chamado.projetoArquivado,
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
  const status = umDe(statusDoChamado, filtro.status);
  const tipo = umDe(tipoDeChamado.enumValues, filtro.tipo);
  const busca = filtro.busca?.trim().slice(0, TAMANHO_MAXIMO_DA_BUSCA);
  // % e _ digitados pelo usuário são texto, não curingas
  const padrao = busca && `%${busca.replace(/[\\%_]/g, "\\$&")}%`;

  const linhas = await ctx.db
    .select({
      id: chamados.id,
      titulo: chamados.titulo,
      tipo: chamados.tipo,
      urgencia: chamados.urgencia,
      abertoEm: chamados.abertoEm,
      solicitante: usuarios.nome,
    })
    .from(chamados)
    .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
    .where(
      and(
        eq(chamados.projetoId, projetoId),
        tipo && eq(chamados.tipo, tipo),
        padrao ? or(ilike(chamados.titulo, padrao), ilike(chamados.descricao, padrao)) : undefined,
      ),
    )
    .orderBy(desc(chamados.abertoEm));

  // shortcut: o status é calculado e por isso filtrado aqui, depois de carregar os Chamados do Projeto;
  // se um Projeto passar de alguns milhares de Chamados, guardar o status calculado em coluna e filtrar no banco.
  const calculados = await carregarStatus(
    ctx.db,
    linhas.map((linha) => linha.id),
  );
  return linhas
    .map((linha) => ({ ...linha, ...calculados.get(linha.id)! }))
    .filter((chamado) => !status || chamado.status === status);
}
