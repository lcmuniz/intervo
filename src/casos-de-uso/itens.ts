import { and, asc, desc, eq, exists, gt, inArray, isNull, lt, max, min, or, sql } from "drizzle-orm";
import type { Conexao } from "@/db";
import {
  anexos,
  anexosDoItem,
  chamados,
  epicos,
  itens,
  projetos,
  sprints,
  tipoDeItem,
  type TipoDeItem,
  usuarios,
  vinculos,
} from "@/db/esquema";
import { ehAdministradorDoProjeto, ehDoTime, exigirGestor, type Usuario } from "./acesso";
import { registrarAlteracoes } from "./alteracoes";
import { listarAnexosDoItem, listarTodosOsAnexosDoChamado } from "./anexos-armazenados";
import {
  consultaDeTexto,
  LIMITE_DA_BUSCA_GLOBAL,
  TAMANHO_MAXIMO_DA_BUSCA,
  TAMANHO_MAXIMO_DA_DESCRICAO,
  TAMANHO_MAXIMO_DO_TITULO,
} from "./chamados";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { bloqueadoresPendentes, listarBloqueadores } from "./bloqueios";
import { codigoDoEpico } from "./epicos";
import { registrarVinculoComItem } from "./linha-do-tempo";
import { notificarItemAtribuido } from "./notificacoes";
import { exigirAcessoAoProjeto, listarProjetos } from "./projetos";
import { carregarStatus, comRecalculo } from "./status-do-chamado";

export const PONTOS_MAXIMOS = 999;

export const movimentos = ["cima", "baixo", "topo"] as const;
export type Movimento = (typeof movimentos)[number];

export const ITEM_CANCELADO = "Este Item foi cancelado.";

/**
 * Trabalho concluído é registro do que foi entregue: não se cancela, não troca de
 * Chamado e não muda de Sprint. Para retomá-lo, o Time o move de coluna no Quadro.
 * Sem isso, cancelar o único Item Concluído tiraria o Chamado de Concluído sem Reabertura.
 */
export function recusarSeItemConcluido(item: { status: string }, oQue: string) {
  if (item.status === "concluido") {
    throw new ErroDeNegocio(
      `Um Item Concluído não pode ${oQue}. Para retomá-lo, mova-o de coluna no Quadro ou reabra o Chamado.`,
    );
  }
}

/** A mesma regra, relida dentro da transação: o Item pode ter sido concluído desde a leitura da página. */
export async function recusarSeItemConcluidoAgora(tx: Conexao, itemId: string, oQue: string) {
  const [item] = await tx.select({ status: itens.status }).from(itens).where(eq(itens.id, itemId));
  if (item) recusarSeItemConcluido(item, oQue);
}

/** O que o Time preenche em um Item. Na edição, o que não vier fica vazio: não há "manter como está". */
export type DadosDoItem = {
  titulo: string;
  descricao: string;
  tipo: TipoDeItem;
  responsavelId?: string | null;
  pontos?: number | null;
  chamadoId?: string | null;
  epicoId?: string | null;
};

/** Itens e Backlog são do Time: o Usuário de negócio só vê os Itens dos Chamados, e pelo Chamado. */
export async function exigirTimeNoProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  if (!ehDoTime(ator.papel)) throw new AcessoNegado();
  return exigirAcessoAoProjeto(ctx, ator, projetoId);
}

/** Para alterar: além de alcançar o Projeto, ele não pode estar arquivado. */
export async function exigirTimeEmProjetoAtivo(ctx: Contexto, ator: Usuario, projetoId: string) {
  const projeto = await exigirTimeNoProjeto(ctx, ator, projetoId);
  if (projeto.arquivadoEm) throw new ErroDeNegocio("Este Projeto está arquivado.");
}

/**
 * Trava o Projeto até o fim da transação. Quem cria ou move Itens passa por aqui,
 * para que duas operações simultâneas não calculem a Ordem sobre os mesmos números.
 */
const travarBacklog = (tx: Conexao, projetoId: string) =>
  tx.select({ id: projetos.id }).from(projetos).where(eq(projetos.id, projetoId)).for("update");

export async function exigirAcessoAoItem(ctx: Contexto, ator: Usuario, itemId: string) {
  if (!ehDoTime(ator.papel) || !ehId(itemId)) throw new AcessoNegado();
  const [item] = await ctx.db.select().from(itens).where(eq(itens.id, itemId));
  if (!item) throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, item.projetoId);
  return item;
}

const consultaDeResponsaveis = (ctx: Contexto, projetoId: string) =>
  ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.ativo, true),
        or(
          ehAdministradorDoProjeto(projetoId),
          and(
            eq(usuarios.papel, "desenvolvedor"),
            exists(
              ctx.db
                .select()
                .from(vinculos)
                .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId))),
            ),
          ),
        ),
      ),
    )
    .orderBy(asc(usuarios.nome));

/** Quem pode ser responsável por um Item do Projeto: Administradores e Desenvolvedores vinculados. */
export async function listarResponsaveisPossiveis(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  return consultaDeResponsaveis(ctx, projetoId);
}

/**
 * Valida e limpa os dados do Item. `atual` traz os vínculos que o Item já tem, que não
 * precisam ser revalidados: um Épico encerrado depois continua no Item.
 */
export async function validarItem(
  ctx: Contexto,
  projetoId: string,
  dados: DadosDoItem,
  atual: { chamadoId: string | null; epicoId: string | null } = { chamadoId: null, epicoId: null },
) {
  // título é uma linha só: quebras viram espaço (ele vai para listas e para o assunto de e-mails)
  const titulo = dados.titulo.replace(/\s+/g, " ").trim();
  const descricao = dados.descricao.trim();
  if (!titulo) throw new ErroDeNegocio("Informe o título.");
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    throw new ErroDeNegocio(
      `O título pode ter no máximo ${TAMANHO_MAXIMO_DO_TITULO} caracteres.`,
    );
  }
  if (descricao.length > TAMANHO_MAXIMO_DA_DESCRICAO) {
    throw new ErroDeNegocio(
      `A descrição pode ter no máximo ${TAMANHO_MAXIMO_DA_DESCRICAO} caracteres.`,
    );
  }
  if (!tipoDeItem.enumValues.includes(dados.tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do Item.");
  }

  const pontos = dados.pontos ?? null;
  if (pontos !== null && !(Number.isInteger(pontos) && pontos >= 0 && pontos <= PONTOS_MAXIMOS)) {
    throw new ErroDeNegocio(
      `Os pontos devem ser um número inteiro de 0 a ${PONTOS_MAXIMOS}.`,
    );
  }

  const responsavelId = dados.responsavelId || null;
  if (responsavelId) {
    const possiveis = ehId(responsavelId) ? await consultaDeResponsaveis(ctx, projetoId) : [];
    if (!possiveis.some((pessoa) => pessoa.id === responsavelId)) {
      throw new ErroDeNegocio("O responsável precisa ser do Time deste Projeto.");
    }
  }

  const chamadoId = dados.chamadoId || null;
  if (chamadoId && chamadoId !== atual.chamadoId) {
    const [chamado] = ehId(chamadoId)
      ? await ctx.db
          .select({ situacao: chamados.situacao })
          .from(chamados)
          .where(and(eq(chamados.id, chamadoId), eq(chamados.projetoId, projetoId)))
      : [];
    if (!chamado) throw new NaoEncontrado("Chamado");
    if (chamado.situacao !== "em_analise") {
      throw new ErroDeNegocio("Só um Chamado Em análise pode receber Itens.");
    }
    await recusarSeConcluido(ctx.db, chamadoId);
  }

  const epicoId = dados.epicoId || null;
  if (epicoId && epicoId !== atual.epicoId) {
    const [epico] = ehId(epicoId)
      ? await ctx.db
          .select({ encerradoEm: epicos.encerradoEm })
          .from(epicos)
          .where(and(eq(epicos.id, epicoId), eq(epicos.projetoId, projetoId)))
      : [];
    if (!epico) throw new NaoEncontrado("Épico");
    if (epico.encerradoEm) throw new ErroDeNegocio("Este Épico está encerrado e não recebe Itens.");
  }

  return { titulo, descricao, tipo: dados.tipo, pontos, responsavelId, chamadoId, epicoId };
}

/** Um Item novo tiraria o Chamado de Concluído sem ninguém decidir: isso é a Reabertura, do Administrador. */
async function recusarSeConcluido(conexao: Conexao, chamadoId: string) {
  if ((await carregarStatus(conexao, [chamadoId])).get(chamadoId)?.status === "concluido") {
    throw new ErroDeNegocio(
      "Este Chamado está Concluído. Para receber Itens, ele precisa ser reaberto.",
    );
  }
}

/** O Item nasce A fazer, no fim do Backlog do Projeto. */
export async function criarItem(
  ctx: Contexto,
  ator: Usuario,
  /** `anexoIds`: anexos do Chamado de origem que o Item leva junto. */
  dados: DadosDoItem & { projetoId: string; anexoIds?: string[] },
) {
  await exigirTimeEmProjetoAtivo(ctx, ator, dados.projetoId);
  const valores = await validarItem(ctx, dados.projetoId, dados);
  const anexoIds = await validarAnexosDaOrigem(ctx, valores.chamadoId, dados.anexoIds ?? []);

  const criado = await comRecalculo(ctx, ator, [valores.chamadoId], async (tx) => {
    // de novo, agora com o Chamado travado: o último Item dele pode ter sido concluído neste instante
    if (valores.chamadoId) await recusarSeConcluido(tx, valores.chamadoId);
    const item = await inserirItem(tx, ctx, ator, dados.projetoId, valores);
    if (anexoIds.length) {
      await tx.insert(anexosDoItem).values(anexoIds.map((anexoId) => ({ itemId: item.id, anexoId })));
    }
    return item;
  });
  if (valores.responsavelId) {
    await notificarItemAtribuido(ctx, {
      projetoId: dados.projetoId,
      itemId: criado.id,
      chamadoId: valores.chamadoId,
      titulo: valores.titulo,
      responsavelId: valores.responsavelId,
      autorId: ator.id,
      autor: ator.nome,
    });
  }
  return criado;
}

/** Tipo de Item que corresponde ao tipo do Chamado, para quem copia o Chamado no Item. */
const tipoDoItemPeloChamado = { problema: "defeito", funcionalidade: "historia" } as const;

/** O que um Item novo pode copiar do Chamado de origem: texto, tipo e anexos (inclusive de comentários). */
export async function origemDoNovoItem(ctx: Contexto, ator: Usuario, projetoId: string, chamadoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const [chamado] = ehId(chamadoId)
    ? await ctx.db
        .select({ titulo: chamados.titulo, descricao: chamados.descricao, tipo: chamados.tipo })
        .from(chamados)
        .where(and(eq(chamados.id, chamadoId), eq(chamados.projetoId, projetoId)))
    : [];
  if (!chamado) throw new NaoEncontrado("Chamado");
  return {
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    tipo: tipoDoItemPeloChamado[chamado.tipo] satisfies TipoDeItem,
    anexos: await listarTodosOsAnexosDoChamado(ctx.db, chamadoId),
  };
}

/** Só anexos do próprio Chamado de origem vão para o Item. */
async function validarAnexosDaOrigem(ctx: Contexto, chamadoId: string | null, anexoIds: string[]) {
  const ids = [...new Set(anexoIds)];
  if (!ids.length) return [];
  if (!chamadoId) throw new ErroDeNegocio("Para levar anexos, escolha o Chamado de origem.");
  const encontrados = ids.every(ehId)
    ? await ctx.db
        .select({ id: anexos.id })
        .from(anexos)
        .where(and(inArray(anexos.id, ids), eq(anexos.chamadoId, chamadoId)))
    : [];
  if (encontrados.length !== ids.length) {
    throw new ErroDeNegocio("Os anexos escolhidos não são do Chamado de origem.");
  }
  return ids;
}

/** Grava um Item já validado no fim do Backlog e registra o vínculo com o Chamado, se houver. Chame dentro de uma transação. */
export async function inserirItem(
  tx: Conexao,
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  valores: Awaited<ReturnType<typeof validarItem>>,
) {
  await travarBacklog(tx, projetoId);
  // a trava do Backlog também serializa a numeração
  const [{ ultimaOrdem, ultimoNumero }] = await tx
    .select({ ultimaOrdem: max(itens.ordem), ultimoNumero: max(itens.numero) })
    .from(itens)
    .where(eq(itens.projetoId, projetoId));
  const [item] = await tx
    .insert(itens)
    .values({ ...valores, projetoId, numero: (ultimoNumero ?? 0) + 1, ordem: (ultimaOrdem ?? 0) + 1, criadoEm: ctx.agora() })
    .returning({ id: itens.id, numero: itens.numero });
  if (valores.chamadoId) {
    await registrarVinculoComItem(tx, ctx, ator, {
      chamadoId: valores.chamadoId,
      itemId: item.id,
      tipo: "item_vinculado",
      tituloDoItem: valores.titulo,
    });
  }
  return item;
}

/**
 * Lê os campos rastreados do Item antes e depois de `alterar` e grava no Registro de alterações
 * o que mudou. Chame dentro da transação da edição.
 */
export async function comAlteracoesDoItem(
  conexao: Conexao,
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
  alterar: () => Promise<void>,
) {
  const ler = async () => {
    const [linha] = await conexao
      .select({
        titulo: itens.titulo,
        descricao: itens.descricao,
        tipo: itens.tipo,
        pontos: itens.pontos,
        responsavel: usuarios.nome,
        numeroDoChamado: chamados.numero,
        tituloDoChamado: chamados.titulo,
        sprint: sprints.nome,
        numeroDoEpico: epicos.numero,
        tituloDoEpico: epicos.titulo,
      })
      .from(itens)
      .leftJoin(usuarios, eq(usuarios.id, itens.responsavelId))
      .leftJoin(chamados, eq(chamados.id, itens.chamadoId))
      .leftJoin(sprints, eq(sprints.id, itens.sprintId))
      .leftJoin(epicos, eq(epicos.id, itens.epicoId))
      .where(eq(itens.id, itemId));
    const { numeroDoChamado, tituloDoChamado, numeroDoEpico, tituloDoEpico, pontos, ...resto } = linha;
    return {
      ...resto,
      pontos: pontos === null ? null : String(pontos),
      chamado: numeroDoChamado === null ? null : `#${numeroDoChamado} ${tituloDoChamado}`,
      epico: numeroDoEpico === null ? null : `${codigoDoEpico(numeroDoEpico)} ${tituloDoEpico}`,
    };
  };
  const antes = await ler();
  await alterar();
  await registrarAlteracoes(conexao, ctx, ator, { itemId }, antes, await ler());
}

/** Trocar o Chamado do Item registra a saída de um e a entrada no outro, na Linha do tempo de cada um. */
export async function editarItem(ctx: Contexto, ator: Usuario, itemId: string, dados: DadosDoItem) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (item.canceladoEm) throw new ErroDeNegocio(ITEM_CANCELADO);
  const valores = await validarItem(ctx, item.projetoId, dados, item);
  if (valores.chamadoId !== item.chamadoId) recusarSeItemConcluido(item, "trocar de Chamado");

  await comRecalculo(ctx, ator, [item.chamadoId, valores.chamadoId], async (tx) => {
    if (valores.chamadoId !== item.chamadoId) {
      await recusarSeItemConcluidoAgora(tx, itemId, "trocar de Chamado");
    }
    await comAlteracoesDoItem(tx, ctx, ator, itemId, async () => {
      // a condição vai no próprio UPDATE: o cancelamento pode acontecer entre a leitura e a gravação
      const gravados = await tx
        .update(itens)
        .set(valores)
        .where(and(eq(itens.id, itemId), isNull(itens.canceladoEm)))
        .returning({ id: itens.id });
      if (!gravados.length) throw new ErroDeNegocio(ITEM_CANCELADO);
    });
    if (valores.chamadoId === item.chamadoId) return;
    if (item.chamadoId) {
      await registrarVinculoComItem(tx, ctx, ator, {
        chamadoId: item.chamadoId,
        itemId,
        tipo: "item_desvinculado",
        tituloDoItem: item.titulo,
      });
    }
    if (valores.chamadoId) {
      await registrarVinculoComItem(tx, ctx, ator, {
        chamadoId: valores.chamadoId,
        itemId,
        tipo: "item_vinculado",
        tituloDoItem: valores.titulo,
      });
    }
  });
  if (valores.responsavelId && valores.responsavelId !== item.responsavelId) {
    await notificarItemAtribuido(ctx, {
      projetoId: item.projetoId,
      itemId,
      chamadoId: valores.chamadoId,
      titulo: valores.titulo,
      responsavelId: valores.responsavelId,
      autorId: ator.id,
      autor: ator.nome,
    });
  }
}

/** O Item sai do Backlog e não muda mais. Nada é apagado: o Chamado continua a mostrá-lo como cancelado. */
export async function cancelarItem(ctx: Contexto, ator: Usuario, itemId: string) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (!item.canceladoEm) recusarSeItemConcluido(item, "ser cancelado");
  await comRecalculo(ctx, ator, [item.chamadoId], async (tx) => {
    if (!item.canceladoEm) await recusarSeItemConcluidoAgora(tx, itemId, "ser cancelado");
    const cancelados = await tx
      .update(itens)
      .set({ canceladoEm: ctx.agora() })
      .where(and(eq(itens.id, itemId), isNull(itens.canceladoEm)))
      .returning({ id: itens.id });
    if (!cancelados.length) throw new ErroDeNegocio(ITEM_CANCELADO);
  });
}

export async function obterItem(ctx: Contexto, ator: Usuario, itemId: string) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  const [chamado] = item.chamadoId
    ? await ctx.db
        .select({
          id: chamados.id,
          numero: chamados.numero,
          titulo: chamados.titulo,
          urgencia: chamados.urgencia,
        })
        .from(chamados)
        .where(eq(chamados.id, item.chamadoId))
    : [];
  const [sprint] = item.sprintId
    ? await ctx.db
        .select({ id: sprints.id, nome: sprints.nome, situacao: sprints.situacao })
        .from(sprints)
        .where(eq(sprints.id, item.sprintId))
    : [];
  const [epico] = item.epicoId
    ? await ctx.db
        .select({ id: epicos.id, numero: epicos.numero, titulo: epicos.titulo })
        .from(epicos)
        .where(eq(epicos.id, item.epicoId))
    : [];
  const [responsavel] = item.responsavelId
    ? await ctx.db
        .select({ id: usuarios.id, nome: usuarios.nome })
        .from(usuarios)
        .where(eq(usuarios.id, item.responsavelId))
    : [];
  return {
    id: item.id,
    projetoId: item.projetoId,
    numero: item.numero,
    titulo: item.titulo,
    descricao: item.descricao,
    tipo: item.tipo,
    status: item.status,
    pontos: item.pontos,
    chamado: chamado ?? null,
    sprint: sprint ?? null,
    epico: epico ?? null,
    responsavel: responsavel ?? null,
    cancelado: item.canceladoEm !== null,
    anexos: await listarAnexosDoItem(ctx.db, item.id),
    bloqueadores: await listarBloqueadores(ctx.db, item.id),
  };
}

/** No Backlog estão os Itens do Projeto sem Sprint e não cancelados. */
const noBacklogDo = (projetoId: string) =>
  and(eq(itens.projetoId, projetoId), isNull(itens.sprintId), isNull(itens.canceladoEm));

/** Itens do Projeto que aguardam trabalho, na Ordem definida pelo Administrador. `epicoId` filtra por Épico. */
export async function listarBacklog(ctx: Contexto, ator: Usuario, projetoId: string, epicoId?: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const linhas = await ctx.db
    .select({
      id: itens.id,
      numero: itens.numero,
      titulo: itens.titulo,
      tipo: itens.tipo,
      status: itens.status,
      pontos: itens.pontos,
      responsavel: usuarios.nome,
      chamadoId: chamados.id,
      chamadoNumero: chamados.numero,
      chamadoTitulo: chamados.titulo,
      chamadoUrgencia: chamados.urgencia,
      epicoId: epicos.id,
      epicoNumero: epicos.numero,
    })
    .from(itens)
    .leftJoin(usuarios, eq(usuarios.id, itens.responsavelId))
    .leftJoin(chamados, eq(chamados.id, itens.chamadoId))
    .leftJoin(epicos, eq(epicos.id, itens.epicoId))
    .where(and(noBacklogDo(projetoId), epicoId && ehId(epicoId) ? eq(itens.epicoId, epicoId) : undefined))
    .orderBy(asc(itens.ordem), asc(itens.criadoEm));
  const bloqueados = await bloqueadoresPendentes(
    ctx.db,
    linhas.map((linha) => linha.id),
  );
  return linhas.map(({ chamadoId, chamadoNumero, chamadoTitulo, chamadoUrgencia, epicoId, epicoNumero, ...item }) => ({
    ...item,
    bloqueadoPor: bloqueados.get(item.id) ?? [],
    epico: epicoId && epicoNumero !== null ? { id: epicoId, numero: epicoNumero } : null,
    chamado:
      chamadoId && chamadoTitulo && chamadoUrgencia && chamadoNumero !== null
        ? { id: chamadoId, numero: chamadoNumero, titulo: chamadoTitulo, urgencia: chamadoUrgencia }
        : null,
  }));
}

/** A Ordem do Backlog é do Administrador. Nas pontas, mover para fora não faz nada. */
export async function moverItemNoBacklog(
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
  movimento: Movimento,
) {
  exigirGestor(ator);
  if (!movimentos.includes(movimento)) throw new ErroDeNegocio("Movimento inválido.");
  const { projetoId } = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  const backlog = noBacklogDo(projetoId);

  await ctx.db.transaction(async (tx) => {
    await travarBacklog(tx, projetoId);
    // relido depois da trava: outra operação pode ter mudado a Ordem ou cancelado o Item
    const [item] = await tx
      .select({ ordem: itens.ordem, canceladoEm: itens.canceladoEm, sprintId: itens.sprintId })
      .from(itens)
      .where(eq(itens.id, itemId));
    if (item.canceladoEm) throw new ErroDeNegocio(ITEM_CANCELADO);
    if (item.sprintId) throw new ErroDeNegocio("Este Item está em uma Sprint.");

    if (movimento === "topo") {
      const [{ primeira }] = await tx.select({ primeira: min(itens.ordem) }).from(itens).where(backlog);
      if (primeira !== null && primeira < item.ordem) {
        await tx.update(itens).set({ ordem: primeira - 1 }).where(eq(itens.id, itemId));
      }
      return;
    }
    // troca de posição com o vizinho imediato
    const [vizinho] = await tx
      .select({ id: itens.id, ordem: itens.ordem })
      .from(itens)
      .where(
        and(backlog, movimento === "cima" ? lt(itens.ordem, item.ordem) : gt(itens.ordem, item.ordem)),
      )
      .orderBy(movimento === "cima" ? desc(itens.ordem) : asc(itens.ordem))
      .limit(1);
    if (!vizinho) return;
    await tx.update(itens).set({ ordem: vizinho.ordem }).where(eq(itens.id, itemId));
    await tx.update(itens).set({ ordem: item.ordem }).where(eq(itens.id, vizinho.id));
  });
}

/** Descrições dos Itens, para a exportação poder ser reimportada. Chame só com ids já filtrados pelas listas. */
export async function descricoesDosItens(ctx: Contexto, ids: string[]) {
  const linhas = ids.length
    ? await ctx.db.select({ id: itens.id, descricao: itens.descricao }).from(itens).where(inArray(itens.id, ids))
    : [];
  return new Map(linhas.map((linha) => [linha.id, linha.descricao]));
}

/**
 * Busca global de Itens, só para o Time, nos Projetos ativos que o ator alcança. "I-42"
 * procura só pelo número; outro texto usa a busca de texto completo no título e na
 * descrição, com os mais relevantes primeiro.
 */
export async function buscarItens(ctx: Contexto, ator: Usuario, termo: string) {
  const busca = termo.trim().slice(0, TAMANHO_MAXIMO_DA_BUSCA);
  if (!busca || !ehDoTime(ator.papel)) return [];
  const projetosAlcancados = await listarProjetos(ctx, ator);
  if (!projetosAlcancados.length) return [];
  const digitos = busca.match(/^I-(\d{1,9})$/i)?.[1];
  const consulta = consultaDeTexto(busca);
  return ctx.db
    .select({ id: itens.id, numero: itens.numero, titulo: itens.titulo, projetoId: projetos.id, projeto: projetos.nome })
    .from(itens)
    .innerJoin(projetos, eq(projetos.id, itens.projetoId))
    .where(
      and(
        inArray(
          itens.projetoId,
          projetosAlcancados.map((projeto) => projeto.id),
        ),
        digitos ? eq(itens.numero, Number(digitos)) : sql`${itens.busca} @@ ${consulta}`,
      ),
    )
    .orderBy(desc(sql`ts_rank(${itens.busca}, ${consulta})`), asc(projetos.nome), desc(itens.numero))
    .limit(LIMITE_DA_BUSCA_GLOBAL);
}
