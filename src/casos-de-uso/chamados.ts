import { and, asc, desc, eq, ilike, inArray, isNotNull, max, or, sql } from "drizzle-orm";
import type { Conexao } from "@/db";
import {
  chamados,
  eventosDoChamado,
  itens,
  projetos,
  sprints,
  tipoDeChamado,
  type TipoDeChamado,
  urgencia,
  type Urgencia,
  usuarios,
} from "@/db/esquema";
import { ehDoTime, ehGestor, type Usuario } from "./acesso";
import {
  type ArquivoRecebido,
  guardarAnexos,
  listarAnexosDoChamado,
  validarAnexos,
} from "./anexos-armazenados";
import { registrarAlteracoes } from "./alteracoes";
import { epicosDoChamado } from "./epicos";
import { alertaDeMeta, avaliarMetasDosChamados, metasDoProjeto, prazoDoChamado } from "./metas";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { statusDoChamado, type StatusDoChamado } from "./derivacao";
import { registrarMudancaDeStatus } from "./linha-do-tempo";
import { notificarChamadoAberto } from "./notificacoes";
import { exigirAcessoAoProjeto, listarProjetos } from "./projetos";
import { carregarUltimaMudancaDeStatus, diasParado } from "./parados";
import { ehRoteiroIntacto } from "./roteiro-de-problema";
import { carregarStatus } from "./status-do-chamado";

export type { StatusDoChamado };

export const TAMANHO_MAXIMO_DO_TITULO = 200;
export const TAMANHO_MAXIMO_DA_DESCRICAO = 20_000;
export const TAMANHO_MAXIMO_DA_BUSCA = 200;

/** Um evento é de status (com `statusNovo`) ou de vínculo com Item (com `item`, o título dele). */
/** Status em que um Chamado ainda pode ser mesclado em outro, como duplicado. */
export const STATUS_MESCLAVEIS: StatusDoChamado[] = [
  "aberto",
  "em_analise",
  "planejado",
  "em_desenvolvimento",
  "em_homologacao",
];

export type EventoDaLinhaDoTempo = {
  tipo: (typeof eventosDoChamado.tipo.enumValues)[number];
  em: Date;
  autor: string;
  statusAnterior: StatusDoChamado | null;
  statusNovo: StatusDoChamado | null;
  detalhe: string | null;
  item: string | null;
};

export type Conteudo = { titulo: string; descricao: string; urgencia: Urgencia };

/** Valida e limpa o que o Solicitante escreve, na abertura e na edição. */
export function validarConteudo(dados: Conteudo): Conteudo {
  // título é uma linha só: quebras viram espaço (ele vai para listas e para o assunto de e-mails)
  const titulo = dados.titulo.replace(/\s+/g, " ").trim();
  const descricao = dados.descricao.trim();
  if (!titulo) throw new ErroDeNegocio("Informe o título.");
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    throw new ErroDeNegocio(
      `O título pode ter no máximo ${TAMANHO_MAXIMO_DO_TITULO} caracteres.`,
    );
  }
  if (!descricao || ehRoteiroIntacto(descricao)) throw new ErroDeNegocio("Informe a descrição.");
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

export function validarTipo(tipo: TipoDeChamado) {
  if (!tipoDeChamado.enumValues.includes(tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do Chamado.");
  }
  return tipo;
}

/**
 * Grava um Chamado já validado com o próximo número do Projeto e o primeiro evento da
 * Linha do tempo. Recebido é a entrada do Chamado de Solicitante externo; Aberto, a dos demais.
 */
export async function gravarChamado(
  ctx: Contexto,
  solicitante: Usuario,
  dados: Conteudo & {
    projetoId: string;
    tipo: TipoDeChamado;
    anexos?: ReturnType<typeof validarAnexos>;
    situacao?: "aberto" | "recebido";
    codigoDeAcompanhamento?: string;
  },
) {
  return ctx.db.transaction((tx) => inserirChamado(tx, ctx, solicitante, dados));
}

/** O miolo de `gravarChamado`, para quem já está numa transação, como a importação. */
export async function inserirChamado(
  tx: Conexao,
  ctx: Contexto,
  solicitante: Usuario,
  dados: Parameters<typeof gravarChamado>[2],
) {
  const situacao = dados.situacao ?? "aberto";
  // trava o Projeto para que dois Chamados simultâneos não recebam o mesmo número
  await tx.select({ id: projetos.id }).from(projetos).where(eq(projetos.id, dados.projetoId)).for("update");
  const [{ ultimo }] = await tx
    .select({ ultimo: max(chamados.numero) })
    .from(chamados)
    .where(eq(chamados.projetoId, dados.projetoId));
  const [chamado] = await tx
    .insert(chamados)
    .values({
      titulo: dados.titulo,
      descricao: dados.descricao,
      urgencia: dados.urgencia,
      tipo: dados.tipo,
      projetoId: dados.projetoId,
      numero: (ultimo ?? 0) + 1,
      solicitanteId: solicitante.id,
      situacao,
      codigoDeAcompanhamento: dados.codigoDeAcompanhamento,
      abertoEm: ctx.agora(),
    })
    .returning({ id: chamados.id, numero: chamados.numero });
  await registrarMudancaDeStatus(tx, ctx, solicitante, {
    chamadoId: chamado.id,
    statusAnterior: null,
    statusNovo: situacao,
  });
  if (dados.anexos?.length) {
    await guardarAnexos(tx, ctx, solicitante, { chamadoId: chamado.id }, dados.anexos);
  }
  return chamado;
}

export async function abrirChamado(
  ctx: Contexto,
  ator: Usuario,
  dados: Conteudo & { projetoId: string; tipo: TipoDeChamado; anexos?: ArquivoRecebido[] },
) {
  if (ator.papel !== "negocio") throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, dados.projetoId);
  const conteudo = validarConteudo(dados);
  const tipo = validarTipo(dados.tipo);
  const anexos = validarAnexos(ctx, dados.anexos);

  const criado = await gravarChamado(ctx, ator, {
    ...conteudo,
    tipo,
    projetoId: dados.projetoId,
    anexos,
  });
  await notificarChamadoAberto(ctx, {
    projetoId: dados.projetoId,
    chamadoId: criado.id,
    numero: criado.numero,
    titulo: conteudo.titulo,
    autorId: ator.id,
    autor: ator.nome,
  });
  return criado;
}

/** Devolve o Chamado se o ator alcança o Projeto dele; AcessoNegado caso contrário, exista ele ou não. */
export async function exigirAcessoAoChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  if (!ehId(chamadoId)) throw new AcessoNegado();
  const [chamado] = await ctx.db.select().from(chamados).where(eq(chamados.id, chamadoId));
  if (!chamado) throw new AcessoNegado();
  const projeto = await exigirAcessoAoProjeto(ctx, ator, chamado.projetoId);
  return { ...chamado, projetoArquivado: projeto.arquivadoEm !== null, projeto };
}

const podeEditar = (ator: Usuario, chamado: { solicitanteId: string; situacao: string }) =>
  chamado.solicitanteId === ator.id && chamado.situacao === "aberto";

/** Aceitar ou reprovar a entrega é de qualquer Usuário de negócio vinculado ao Projeto (ou do Administrador). */
export const podeHomologar = (
  ator: Usuario,
  chamado: { projetoArquivado: boolean },
) => (ator.papel === "administrador" || ator.papel === "negocio") && !chamado.projetoArquivado;

/** Cancelar é de qualquer Usuário de negócio vinculado ao Projeto, em qualquer status menos Concluído. */
export const podeCancelar = (
  ator: Usuario,
  chamado: { projetoArquivado: boolean },
  status: StatusDoChamado,
) =>
  ator.papel === "negocio" &&
  status !== "concluido" &&
  status !== "cancelado" &&
  !chamado.projetoArquivado;

/** O Repasse do Chamado externo à Triagem é de qualquer Usuário de negócio vinculado ao Projeto. */
export const podeRepassar = (
  ator: Usuario,
  chamado: { situacao: string; projetoArquivado: boolean },
) => ator.papel === "negocio" && chamado.situacao === "recebido" && !chamado.projetoArquivado;

/** Triagem é do Administrador ou do Gerente do Projeto, sobre Chamado Aberto de Projeto que não foi arquivado. */
export const podeTriar = (
  ator: Usuario,
  chamado: { situacao: string; projetoArquivado: boolean },
) => ehGestor(ator.papel) && chamado.situacao === "aberto" && !chamado.projetoArquivado;

export async function obterChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  const [{ papel, email, ...solicitante }] = await ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome, papel: usuarios.papel, email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, chamado.solicitanteId));
  const [homologadoPor] = chamado.homologadoPorId
    ? await ctx.db
        .select({ id: usuarios.id, nome: usuarios.nome })
        .from(usuarios)
        .where(eq(usuarios.id, chamado.homologadoPorId))
    : [];
  const [canceladoPor] = chamado.canceladoPorId
    ? await ctx.db
        .select({ id: usuarios.id, nome: usuarios.nome })
        .from(usuarios)
        .where(eq(usuarios.id, chamado.canceladoPorId))
    : [];
  const [original] = chamado.duplicadoDeId
    ? await ctx.db
        .select({ id: chamados.id, numero: chamados.numero, titulo: chamados.titulo })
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
  const metas = (
    await avaliarMetasDosChamados(ctx.db, [{ ...chamado, status }], metasDoProjeto(chamado.projeto), ctx.agora())
  ).get(chamado.id)!;
  return {
    id: chamado.id,
    numero: chamado.numero,
    projetoId: chamado.projetoId,
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    tipo: chamado.tipo,
    urgencia: chamado.urgencia,
    status,
    /** Fim da Sprint mais distante dos Itens que faltam, como AAAA-MM-DD; null é "sem previsão". */
    previsao,
    /** Metas de atendimento em detalhe, só para o Time. */
    metas: ehDoTime(ator.papel) ? metas : null,
    /** O que o negócio vê das metas: dentro ou fora do prazo. */
    prazo: prazoDoChamado(metas),
    /** Épicos dos Itens do Chamado, com progresso; todos os papéis veem. */
    epicos: await epicosDoChamado(ctx, chamado.id),
    abertoEm: chamado.abertoEm,
    solicitante,
    /** E-mail de quem abriu pelo formulário público; null nos Chamados abertos por Usuário de negócio. */
    solicitanteExterno: papel === "externo" ? { email } : null,
    homologacao:
      chamado.homologadoEm && status === "concluido"
        ? { em: chamado.homologadoEm, por: homologadoPor ?? null }
        : null,
    recusa:
      chamado.situacao === "recusado"
        ? { motivo: chamado.motivoDaRecusa ?? "", duplicadoDe: original ?? null, mesclado: chamado.mescladoEm !== null }
        : null,
    /** Duplicados mesclados neste Chamado; os comentários deles ficaram lá. */
    mesclados: await ctx.db
      .select({ id: chamados.id, numero: chamados.numero, titulo: chamados.titulo })
      .from(chamados)
      .where(and(eq(chamados.duplicadoDeId, chamado.id), isNotNull(chamados.mescladoEm)))
      .orderBy(asc(chamados.numero)),
    cancelamento:
      chamado.situacao === "cancelado"
        ? {
            motivo: chamado.motivoDoCancelamento ?? "",
            em: chamado.canceladoEm,
            por: canceladoPor ?? null,
          }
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
    podeRepassar: podeRepassar(ator, chamado),
    podeHomologar: podeHomologar(ator, chamado) && status === "em_homologacao",
    podeCancelar: podeCancelar(ator, chamado, status),
    podeReabrir:
      ehGestor(ator.papel) &&
      (status === "concluido" || status === "recusado") &&
      !chamado.projetoArquivado,
    podeMesclar: ehGestor(ator.papel) && STATUS_MESCLAVEIS.includes(status) && !chamado.projetoArquivado,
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
  await ctx.db.transaction(async (tx) => {
    // relido com trava: a Triagem pode acontecer entre a leitura acima e a gravação
    const [antes] = await tx
      .select({
        titulo: chamados.titulo,
        descricao: chamados.descricao,
        urgencia: chamados.urgencia,
        situacao: chamados.situacao,
      })
      .from(chamados)
      .where(eq(chamados.id, chamadoId))
      .for("update");
    if (antes?.situacao !== "aberto") {
      throw new ErroDeNegocio("Este Chamado já passou pela Triagem e não pode mais ser editado.");
    }
    await tx.update(chamados).set(conteudo).where(eq(chamados.id, chamadoId));
    await registrarAlteracoes(tx, ctx, ator, { chamadoId }, antes, conteudo);
  });
}

/** Vem do endereço da página: valores que não existem são ignorados, não recusados. */
export type FiltroDeChamados = {
  status?: string | readonly string[];
  tipo?: string;
  busca?: string;
  /** Só os Chamados parados além do limite do Projeto. */
  parados?: boolean;
  /**
   * "fora": alguma Meta de atendimento estourada ou cumprida fora do prazo.
   * "perto" e "estourada": meta ainda em aberto nesse estado; só o Time filtra por elas.
   */
  prazo?: string;
};

const umDe = <T extends string>(validos: readonly T[], valor: string | undefined) =>
  validos.find((valido) => valido === valor);

function normalizarFiltroDeStatus(valor: FiltroDeChamados["status"]) {
  if (valor === undefined) return null;
  if (Array.isArray(valor)) {
    const validos = valor.filter((item): item is StatusDoChamado =>
      (statusDoChamado as readonly string[]).includes(item),
    );
    // lista vazia explícita significa "nenhum status marcado"
    if (valor.length === 0) return new Set<StatusDoChamado>();
    return validos.length ? new Set<StatusDoChamado>(validos) : null;
  }
  if (typeof valor !== "string") return null;
  const partes = valor
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const validos = partes.filter((item): item is StatusDoChamado =>
    (statusDoChamado as readonly string[]).includes(item),
  );
  return validos.length ? new Set<StatusDoChamado>(validos) : null;
}

// % e _ digitados pelo usuário são texto, não curingas
export const padraoDeBusca = (busca: string) => `%${busca.replace(/[\\%_]/g, "\\$&")}%`;

/** O número em "123" ou "#123", se couber na coluna; senão, null. */
function numeroBuscado(busca: string | undefined) {
  const digitos = busca?.match(/^#?(\d+)$/)?.[1];
  const numero = digitos ? Number(digitos) : null;
  return numero !== null && Number.isSafeInteger(numero) && numero <= 2_147_483_647 ? numero : null;
}

export const LIMITE_DA_BUSCA_GLOBAL = 50;

/** O termo como consulta de texto completo, na mesma configuração da coluna `busca` (sem acento, com radicais). */
export const consultaDeTexto = (termo: string) => sql`websearch_to_tsquery('portugues_sem_acento', ${termo})`;

/**
 * Busca Chamados em todos os Projetos ativos que o ator alcança. "#123" procura só pelo
 * número, em qualquer desses Projetos; outro texto usa a busca de texto completo no título e
 * na descrição (e o número, se for só dígitos), com os mais relevantes primeiro. Comentários
 * não entram, então nada interno aparece para o Usuário de negócio. Volta no máximo
 * LIMITE_DA_BUSCA_GLOBAL resultados.
 */
export async function buscarChamados(ctx: Contexto, ator: Usuario, termo: string) {
  const busca = termo.trim().slice(0, TAMANHO_MAXIMO_DA_BUSCA);
  if (!busca) return [];
  const projetosAlcancados = await listarProjetos(ctx, ator);
  if (!projetosAlcancados.length) return [];
  const numero = numeroBuscado(busca);
  const consulta = consultaDeTexto(busca);
  const criterio = busca.startsWith("#")
    ? numero !== null
      ? eq(chamados.numero, numero)
      : undefined
    : or(sql`${chamados.busca} @@ ${consulta}`, numero !== null ? eq(chamados.numero, numero) : undefined);
  if (!criterio) return [];

  return ctx.db
    .select({
      id: chamados.id,
      numero: chamados.numero,
      titulo: chamados.titulo,
      projetoId: projetos.id,
      projeto: projetos.nome,
    })
    .from(chamados)
    .innerJoin(projetos, eq(projetos.id, chamados.projetoId))
    .where(
      and(
        inArray(
          chamados.projetoId,
          projetosAlcancados.map((projeto) => projeto.id),
        ),
        criterio,
      ),
    )
    // empate na relevância (sempre, no "#123") mantém os Projetos juntos
    .orderBy(desc(sql`ts_rank(${chamados.busca}, ${consulta})`), asc(projetos.nome), desc(chamados.abertoEm), desc(chamados.numero))
    .limit(LIMITE_DA_BUSCA_GLOBAL);
}

/** Todos os Chamados do Projeto, de qualquer Solicitante, do mais novo ao mais antigo. */
export async function listarChamados(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  filtro: FiltroDeChamados = {},
) {
  const projeto = await exigirAcessoAoProjeto(ctx, ator, projetoId);
  const statusPermitidos = normalizarFiltroDeStatus(filtro.status);
  const tipo = umDe(tipoDeChamado.enumValues, filtro.tipo);
  const busca = filtro.busca?.trim().slice(0, TAMANHO_MAXIMO_DA_BUSCA);
  const padrao = busca && padraoDeBusca(busca);
  const numeroInt = numeroBuscado(busca);

  const linhas = await ctx.db
    .select({
      id: chamados.id,
      numero: chamados.numero,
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
        padrao
          ? or(
              ilike(chamados.titulo, padrao),
              ilike(chamados.descricao, padrao),
              numeroInt !== null ? eq(chamados.numero, numeroInt) : undefined,
            )
          : undefined,
      ),
    )
    .orderBy(desc(chamados.abertoEm), desc(chamados.numero));

  // shortcut: o status é calculado e por isso filtrado aqui, depois de carregar os Chamados do Projeto;
  // se um Projeto passar de alguns milhares de Chamados, guardar o status calculado em coluna e filtrar no banco.
  const ids = linhas.map((linha) => linha.id);
  const [calculados, mudancas] = await Promise.all([
    carregarStatus(ctx.db, ids),
    carregarUltimaMudancaDeStatus(ctx.db, ids),
  ]);
  const metas = await avaliarMetasDosChamados(
    ctx.db,
    linhas.map((linha) => ({ ...linha, status: calculados.get(linha.id)!.status })),
    metasDoProjeto(projeto),
    ctx.agora(),
  );
  const limites = {
    entrada: projeto.diasAteParadoNaEntrada,
    homologacao: projeto.diasAteParadoNaHomologacao,
  };
  // o destaque de parado é ferramenta de gestão: o negócio não o vê nem filtra por ele
  const gestor = ehGestor(ator.papel);
  const doTime = ehDoTime(ator.papel);
  return linhas
    .map((linha) => {
      const calculado = calculados.get(linha.id)!;
      const paradoHaDias = gestor
        ? diasParado(calculado.status, mudancas.get(linha.id), limites, ctx.agora())
        : null;
      const daLinha = metas.get(linha.id)!;
      return {
        ...linha,
        ...calculado,
        paradoHaDias,
        prazo: prazoDoChamado(daLinha),
        alertaDeMeta: doTime ? alertaDeMeta(daLinha) : null,
      };
    })
    .filter((chamado) => !statusPermitidos || statusPermitidos.has(chamado.status))
    .filter((chamado) => !gestor || !filtro.parados || chamado.paradoHaDias !== null)
    .filter((chamado) =>
      filtro.prazo === "fora"
        ? chamado.prazo === "fora"
        : filtro.prazo === "perto" || filtro.prazo === "estourada"
          ? chamado.alertaDeMeta === filtro.prazo
          : true,
    );
}

/**
 * Descrição e e-mail do Solicitante dos Chamados, para a exportação poder ser reimportada.
 * As listas não carregam esses campos. Chame só com ids já filtrados por `listarChamados`.
 */
export async function complementoDaExportacao(ctx: Contexto, ids: string[]) {
  const linhas = ids.length
    ? await ctx.db
        .select({ id: chamados.id, descricao: chamados.descricao, email: usuarios.email })
        .from(chamados)
        .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
        .where(inArray(chamados.id, ids))
    : [];
  return new Map(linhas.map(({ id, ...resto }) => [id, resto]));
}
