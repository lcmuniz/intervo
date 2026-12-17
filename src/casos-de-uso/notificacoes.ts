import { and, desc, eq, exists, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import {
  type ChamadoEntregue,
  chamados,
  comentarios,
  itens,
  notificacoes,
  type Papel,
  projetos,
  type TipoDeNotificacao,
  usuarios,
  vinculos,
} from "@/db/esquema";
import { ehAdministradorDoProjeto, PAPEIS_DO_TIME, type Usuario } from "./acesso";
import { type Contexto, ehId, type Mensagem } from "./contexto";
import { nomeDoStatus, type StatusDoChamado } from "./derivacao";
import { extrairMencoes } from "./mencoes";

function resumirTexto(texto: string, maximo = 180) {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= maximo) return limpo;
  return `${limpo.slice(0, maximo - 1).trimEnd()}…`;
}

/**
 * Grava notificações na central de notificações dentro do sistema.
 * Nunca notifica o próprio autor e nunca interrompe a operação que a originou.
 */
async function gravarNotificacoes(
  ctx: Contexto,
  destinatarioIds: Iterable<string>,
  dados: {
    projetoId: string;
    chamadoId?: string | null;
    itemId?: string | null;
    autorId: string;
    tipo: TipoDeNotificacao;
    titulo: string;
    detalhe?: string | null;
    link: string;
  },
) {
  const ids = [...new Set(destinatarioIds)].filter((id) => id && id !== dados.autorId);
  if (!ids.length) return;
  try {
    const agora = ctx.agora();
    await ctx.db.insert(notificacoes).values(
      ids.map((usuarioId) => ({
        usuarioId,
        projetoId: dados.projetoId,
        chamadoId: dados.chamadoId ?? null,
        itemId: dados.itemId ?? null,
        autorId: dados.autorId,
        tipo: dados.tipo,
        titulo: dados.titulo,
        detalhe: dados.detalhe ?? null,
        link: dados.link,
        criadoEm: agora,
      })),
    );
  } catch (erro) {
    console.error("Falha ao registrar notificações na central", erro);
  }
}

/** Usuários ativos do Projeto com um dos papéis informados (Administradores alcançam todos os Projetos). */
async function usuariosDoProjetoComPapeis(ctx: Contexto, projetoId: string, papeis: Papel[]) {
  const incluiAdmin = papeis.includes("administrador");
  const vinculados = papeis.filter((p) => p !== "administrador");
  const condicoes = [];
  if (incluiAdmin) condicoes.push(ehAdministradorDoProjeto(projetoId));
  if (vinculados.length) {
    condicoes.push(
      and(
        inArray(usuarios.papel, vinculados),
        exists(
          ctx.db
            .select({ um: vinculos.usuarioId })
            .from(vinculos)
            .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId))),
        ),
      ),
    );
  }
  if (!condicoes.length) return [];
  const linhas = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.ativo, true), condicoes.length === 1 ? condicoes[0] : or(...condicoes)));
  return linhas.map((l) => l.id);
}

/** Responsáveis ativos e vinculados pelos Itens não cancelados de um Chamado. */
async function responsaveisDoChamado(ctx: Contexto, chamadoId: string, projetoId: string) {
  const linhas = await ctx.db
    .selectDistinct({ id: usuarios.id })
    .from(itens)
    .innerJoin(usuarios, eq(usuarios.id, itens.responsavelId))
    .where(
      and(
        eq(itens.chamadoId, chamadoId),
        isNull(itens.canceladoEm),
        isNotNull(itens.responsavelId),
        eq(usuarios.ativo, true),
        or(
          ehAdministradorDoProjeto(projetoId),
          exists(
            ctx.db
              .select({ um: vinculos.usuarioId })
              .from(vinculos)
              .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId))),
          ),
        ),
      ),
    );
  return linhas.map((l) => l.id);
}

/**
 * Envia um e-mail ao Solicitante do Chamado, se ele estiver ativo e ainda
 * vinculado ao Projeto: quem perdeu o acesso ao Chamado não recebe mais notícias dele. Chame depois
 * de a operação estar gravada: uma falha de envio é registrada no log do
 * servidor e não desfaz nem interrompe o que a originou.
 */
async function avisarSolicitante(
  ctx: Contexto,
  chamadoId: string,
  montar: (dados: { solicitante: string; titulo: string; link: string }) => Omit<Mensagem, "para">,
  /** Não avisa quando o Solicitante é quem fez a ação. */
  autorId?: string,
) {
  try {
    const [chamado] = await ctx.db
      .select({
        titulo: chamados.titulo,
        projetoId: chamados.projetoId,
        solicitanteId: usuarios.id,
        solicitante: usuarios.nome,
        email: usuarios.email,
        ativo: usuarios.ativo,
      })
      .from(chamados)
      .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
      .innerJoin(
        vinculos,
        and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, chamados.projetoId)),
      )
      .where(eq(chamados.id, chamadoId));
    if (!chamado?.ativo || chamado.solicitanteId === autorId) return;

    await ctx.correio.enviar({
      para: chamado.email,
      ...montar({
        solicitante: chamado.solicitante,
        titulo: chamado.titulo,
        link: `${ctx.urlBase}/projetos/${chamado.projetoId}/chamados/${chamadoId}`,
      }),
    });
  } catch (erro) {
    console.error(`Falha ao notificar o Solicitante do Chamado ${chamadoId}`, erro);
  }
}

/** Endereço público onde o Solicitante externo acompanha o Chamado, sem entrar no sistema. */
export const linkDeAcompanhamento = (ctx: Contexto, codigo: string, comentarioId?: string) =>
  `${ctx.urlBase}/acompanhar/${codigo}${comentarioId ? `#comentario-${comentarioId}` : ""}`;

/**
 * E-mail ao Solicitante externo do Chamado, se houver um. Como em avisarSolicitante,
 * chame depois de gravar: falha de envio vai para o log e não desfaz nada.
 */
async function avisarSolicitanteExterno(
  ctx: Contexto,
  chamadoId: string,
  montar: (dados: { solicitante: string; titulo: string; numero: number; codigo: string }) => Omit<Mensagem, "para">,
) {
  try {
    const [chamado] = await ctx.db
      .select({
        titulo: chamados.titulo,
        numero: chamados.numero,
        codigo: chamados.codigoDeAcompanhamento,
        solicitante: usuarios.nome,
        email: usuarios.email,
        papel: usuarios.papel,
      })
      .from(chamados)
      .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
      .where(eq(chamados.id, chamadoId));
    if (!chamado?.codigo || chamado.papel !== "externo") return;
    await ctx.correio.enviar({
      para: chamado.email,
      ...montar({ ...chamado, codigo: chamado.codigo }),
    });
  } catch (erro) {
    console.error(`Falha ao notificar o Solicitante externo do Chamado ${chamadoId}`, erro);
  }
}

/** Chamado externo recebido: o Solicitante ganha o link de acompanhamento, e a área de negócio, o aviso para o Repasse. */
export async function notificarChamadoRecebido(
  ctx: Contexto,
  dados: { projetoId: string; chamadoId: string; numero: number; titulo: string; autorId: string; autor: string },
) {
  await avisarSolicitanteExterno(ctx, dados.chamadoId, ({ solicitante, titulo, numero, codigo }) => ({
    assunto: `Recebemos seu Chamado #${numero}: “${titulo}”`,
    texto: `Olá, ${solicitante}.\n\nRecebemos seu Chamado “${titulo}”. Por este link você acompanha o andamento, responde às perguntas da equipe e envia novas informações:\n\n${linkDeAcompanhamento(ctx, codigo)}\n\nGuarde este e-mail: o link é a sua forma de acesso ao Chamado.`,
  }));
  try {
    const negocio = await usuariosDoProjetoComPapeis(ctx, dados.projetoId, ["negocio"]);
    await gravarNotificacoes(ctx, negocio, {
      projetoId: dados.projetoId,
      chamadoId: dados.chamadoId,
      autorId: dados.autorId,
      tipo: "chamado_aberto",
      titulo: `Chamado externo #${dados.numero} aguardando Repasse`,
      detalhe: `${dados.autor} abriu “${resumirTexto(dados.titulo, 120)}”`,
      link: `/projetos/${dados.projetoId}/chamados/${dados.chamadoId}`,
    });
  } catch (erro) {
    console.error(`Falha ao notificar recebimento do Chamado ${dados.chamadoId}`, erro);
  }
}

/** Comentário dirigido ao Solicitante externo: vai por e-mail, com link direto para ele. */
export async function notificarComentarioAoSolicitante(
  ctx: Contexto,
  comentario: { chamadoId: string; comentarioId: string; autor: string; texto: string },
) {
  await avisarSolicitanteExterno(ctx, comentario.chamadoId, ({ solicitante, titulo, numero, codigo }) => ({
    assunto: `Nova mensagem no seu Chamado #${numero}: “${titulo}”`,
    texto: `Olá, ${solicitante}.\n\n${comentario.autor} escreveu no seu Chamado “${titulo}”:\n\n${comentario.texto}\n\nPara ver e responder, acesse:\n${linkDeAcompanhamento(ctx, codigo, comentario.comentarioId)}`,
  }));
}

/** Avisa Gerentes vinculados e Administradores na central quando um novo Chamado entra na fila de Triagem. */
export async function notificarChamadoAberto(
  ctx: Contexto,
  dados: {
    projetoId: string;
    chamadoId: string;
    numero: number;
    titulo: string;
    autorId: string;
    autor: string;
  },
) {
  try {
    const gestores = await usuariosDoProjetoComPapeis(ctx, dados.projetoId, [
      "gerente",
      "administrador",
    ]);
    await gravarNotificacoes(ctx, gestores, {
      projetoId: dados.projetoId,
      chamadoId: dados.chamadoId,
      autorId: dados.autorId,
      tipo: "chamado_aberto",
      titulo: `Novo Chamado #${dados.numero} aguardando Triagem`,
      detalhe: `${dados.autor} abriu “${resumirTexto(dados.titulo, 120)}”`,
      link: `/projetos/${dados.projetoId}/chamados/${dados.chamadoId}`,
    });
  } catch (erro) {
    console.error(`Falha ao notificar abertura do Chamado ${dados.chamadoId}`, erro);
  }
}

export type MudancaDeStatus = {
  chamadoId: string;
  statusAnterior: StatusDoChamado;
  statusNovo: StatusDoChamado;
  /** Quem causou a mudança: usado na central para não notificar a si mesmo. */
  autorId?: string;
  /** Motivo da Recusa ou do Cancelamento, ou "Reabertura". */
  detalhe?: string;
};

const desfechoParaOSolicitanteExterno: Partial<Record<StatusDoChamado, string>> = {
  concluido: "concluído",
  recusado: "recusado",
  cancelado: "cancelado",
};

/** Solicitantes de duplicados mesclados no Chamado, ativos e ainda vinculados ao Projeto. */
async function solicitantesMesclados(ctx: Contexto, chamadoId: string) {
  return ctx.db
    .selectDistinct({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email })
    .from(chamados)
    .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
    .innerJoin(vinculos, and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, chamados.projetoId)))
    .where(and(eq(chamados.duplicadoDeId, chamadoId), isNotNull(chamados.mescladoEm), eq(usuarios.ativo, true)));
}

export async function notificarMudancaDeStatus(ctx: Contexto, mudanca: MudancaDeStatus) {
  const complemento =
    (mudanca.statusNovo === "recusado" || mudanca.statusNovo === "cancelado") && mudanca.detalhe
      ? `\n\nMotivo: ${mudanca.detalhe}`
      : mudanca.detalhe
        ? ` (${mudanca.detalhe})`
        : "";
  const pedido =
    mudanca.statusNovo === "em_homologacao"
      ? "\n\nO trabalho foi concluído. Confira o resultado e aceite ou reprove a entrega na página do Chamado."
      : "";

  // o Solicitante externo só recebe o desfecho: as etapas do meio são assunto da área de negócio
  const desfecho = desfechoParaOSolicitanteExterno[mudanca.statusNovo];
  if (desfecho) {
    await avisarSolicitanteExterno(ctx, mudanca.chamadoId, ({ solicitante, titulo, numero, codigo }) => ({
      assunto: `Seu Chamado #${numero} foi ${desfecho}`,
      texto: `Olá, ${solicitante}.\n\nSeu Chamado “${titulo}” foi ${desfecho}.${mudanca.detalhe && mudanca.statusNovo !== "concluido" ? `\n\nMotivo: ${mudanca.detalhe}` : ""}\n\nO histórico continua disponível em:\n${linkDeAcompanhamento(ctx, codigo)}`,
    }));
  }

  await avisarSolicitante(ctx, mudanca.chamadoId, ({ solicitante, titulo, link }) => ({
    assunto: `Chamado “${titulo}”: ${nomeDoStatus[mudanca.statusNovo]}`,
    texto: `Olá, ${solicitante}.\n\nO Chamado “${titulo}” passou de ${nomeDoStatus[mudanca.statusAnterior]} para ${nomeDoStatus[mudanca.statusNovo]}${complemento}${complemento.startsWith("\n") ? "" : "."}${pedido}\n\nPara acompanhar, acesse:\n${link}`,
  }));

  // Notificação na central do sistema
  try {
    const [chamado] = await ctx.db
      .select({
        projetoId: chamados.projetoId,
        numero: chamados.numero,
        titulo: chamados.titulo,
        solicitanteId: chamados.solicitanteId,
      })
      .from(chamados)
      .where(eq(chamados.id, mudanca.chamadoId));
    if (!chamado || !mudanca.autorId) return;

    const destinatarios = new Set<string>();
    // Administradores acompanham todas as mudanças de status (exceto quando eles mesmos fizeram a ação)
    for (const id of await usuariosDoProjetoComPapeis(ctx, chamado.projetoId, ["administrador"])) {
      destinatarios.add(id);
    }
    // Solicitante, se ainda ativo e vinculado
    const [solicitanteAtivo] = await ctx.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .innerJoin(
        vinculos,
        and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, chamado.projetoId)),
      )
      .where(and(eq(usuarios.id, chamado.solicitanteId), eq(usuarios.ativo, true)));
    if (solicitanteAtivo) destinatarios.add(solicitanteAtivo.id);
    // quem abriu um duplicado mesclado neste Chamado acompanha o original como se fosse seu
    const mesclados = (await solicitantesMesclados(ctx, mudanca.chamadoId)).filter(
      (pessoa) => pessoa.id !== chamado.solicitanteId,
    );
    for (const pessoa of mesclados) {
      destinatarios.add(pessoa.id);
      try {
        await ctx.correio.enviar({
          para: pessoa.email,
          assunto: `Chamado “${chamado.titulo}”: ${nomeDoStatus[mudanca.statusNovo]}`,
          texto: `Olá, ${pessoa.nome}.\n\nO Chamado “${chamado.titulo}”, em que o seu foi mesclado, passou de ${nomeDoStatus[mudanca.statusAnterior]} para ${nomeDoStatus[mudanca.statusNovo]}.\n\nPara acompanhar, acesse:\n${ctx.urlBase}/projetos/${chamado.projetoId}/chamados/${mudanca.chamadoId}`,
        });
      } catch (erro) {
        console.error(`Falha ao avisar ${pessoa.id} sobre o Chamado ${mudanca.chamadoId}`, erro);
      }
    }

    if (mudanca.statusNovo === "em_homologacao") {
      // qualquer pessoa de negócio do Projeto pode homologar
      for (const id of await usuariosDoProjetoComPapeis(ctx, chamado.projetoId, ["negocio"])) {
        destinatarios.add(id);
      }
    } else if (
      mudanca.statusNovo === "concluido" ||
      // o Time precisa saber que o trabalho em curso perdeu o sentido
      mudanca.statusNovo === "cancelado" ||
      mudanca.detalhe?.startsWith("Reprovado na homologação")
    ) {
      for (const id of await usuariosDoProjetoComPapeis(ctx, chamado.projetoId, ["gerente"])) {
        destinatarios.add(id);
      }
      for (const id of await responsaveisDoChamado(ctx, mudanca.chamadoId, chamado.projetoId)) {
        destinatarios.add(id);
      }
    }

    const transicao = `De ${nomeDoStatus[mudanca.statusAnterior]} para ${nomeDoStatus[mudanca.statusNovo]}`;
    const detalhe = mudanca.detalhe
      ? `${transicao} — ${resumirTexto(mudanca.detalhe, 140)}`
      : `${transicao} · ${resumirTexto(chamado.titulo, 120)}`;

    await gravarNotificacoes(ctx, destinatarios, {
      projetoId: chamado.projetoId,
      chamadoId: mudanca.chamadoId,
      autorId: mudanca.autorId,
      tipo: "status_alterado",
      titulo: `Chamado #${chamado.numero} agora está ${nomeDoStatus[mudanca.statusNovo]}`,
      detalhe,
      link: `/projetos/${chamado.projetoId}/chamados/${mudanca.chamadoId}`,
    });
  } catch (erro) {
    console.error(`Falha ao gravar notificação de status do Chamado ${mudanca.chamadoId}`, erro);
  }
}

/** Das pessoas citadas, as ativas, com um desses papéis e que alcançam o Projeto (vínculo ou Administrador). */
async function citadosQuePodemVer(ctx: Contexto, usernames: string[], projetoId: string, papeis: Papel[]) {
  const citados = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(
      and(
        inArray(usuarios.username, usernames),
        eq(usuarios.ativo, true),
        inArray(usuarios.papel, papeis),
        or(
          ehAdministradorDoProjeto(projetoId),
          exists(
            ctx.db
              .select({ um: vinculos.usuarioId })
              .from(vinculos)
              .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId))),
          ),
        ),
      ),
    );
  return new Set(citados.map((citado) => citado.id));
}

/**
 * Notifica quem foi citado com @username no comentário. Só alcança quem está ativo, pode
 * ver o Chamado (vinculado ao Projeto ou Administrador) e pode ver o comentário: o Usuário
 * de negócio citado em Comentário interno não é notificado. Devolve quem foi notificado,
 * para que essas pessoas não recebam também o aviso comum do comentário.
 */
export async function notificarMencoes(
  ctx: Contexto,
  comentario: { chamadoId: string; autorId: string; autor: string; texto: string; interno: boolean },
) {
  const usernames = extrairMencoes(comentario.texto);
  if (!usernames.length) return new Set<string>();
  try {
    const [chamado] = await ctx.db
      .select({ projetoId: chamados.projetoId, numero: chamados.numero })
      .from(chamados)
      .where(eq(chamados.id, comentario.chamadoId));
    if (!chamado) return new Set<string>();

    const papeis: Papel[] = comentario.interno ? PAPEIS_DO_TIME : [...PAPEIS_DO_TIME, "negocio"];
    const ids = await citadosQuePodemVer(ctx, usernames, chamado.projetoId, papeis);
    ids.delete(comentario.autorId);
    await gravarNotificacoes(ctx, ids, {
      projetoId: chamado.projetoId,
      chamadoId: comentario.chamadoId,
      autorId: comentario.autorId,
      tipo: "mencao",
      titulo: `${comentario.autor} citou você no Chamado #${chamado.numero}`,
      detalhe: resumirTexto(comentario.texto),
      link: `/projetos/${chamado.projetoId}/chamados/${comentario.chamadoId}`,
    });
    return ids;
  } catch (erro) {
    console.error(`Falha ao gravar notificação de menção no Chamado ${comentario.chamadoId}`, erro);
    return new Set<string>();
  }
}

/** Só para Comentário público: quem chama garante que o interno nunca passa por aqui. */
export async function notificarComentarioPublico(
  ctx: Contexto,
  comentario: { chamadoId: string; autorId: string; autor: string; texto: string },
  /** Quem já foi notificado pela menção não recebe o aviso comum. */
  jaAvisados = new Set<string>(),
) {
  await avisarSolicitante(
    ctx,
    comentario.chamadoId,
    ({ solicitante, titulo, link }) => ({
      assunto: `Novo comentário no Chamado “${titulo}”`,
      texto: `Olá, ${solicitante}.\n\n${comentario.autor} comentou no Chamado “${titulo}”:\n\n${comentario.texto}\n\nPara responder, acesse:\n${link}`,
    }),
    comentario.autorId,
  );

  try {
    const [chamado] = await ctx.db
      .select({
        projetoId: chamados.projetoId,
        numero: chamados.numero,
        solicitanteId: chamados.solicitanteId,
        codigoDeAcompanhamento: chamados.codigoDeAcompanhamento,
      })
      .from(chamados)
      .where(eq(chamados.id, comentario.chamadoId));
    if (!chamado) return;

    const destinatarios = new Set<string>();
    // Gerentes do Projeto e Administradores
    for (const id of await usuariosDoProjetoComPapeis(ctx, chamado.projetoId, [
      "gerente",
      "administrador",
    ])) {
      destinatarios.add(id);
    }
    // Responsáveis pelos Itens do Chamado
    for (const id of await responsaveisDoChamado(ctx, comentario.chamadoId, chamado.projetoId)) {
      destinatarios.add(id);
    }
    // Chamado externo: a área de negócio responde pelo Solicitante, então acompanha a conversa
    if (chamado.codigoDeAcompanhamento) {
      for (const id of await usuariosDoProjetoComPapeis(ctx, chamado.projetoId, ["negocio"])) {
        destinatarios.add(id);
      }
    }
    // Solicitante + demais participantes que já comentaram publicamente (ativos e ainda com acesso)
    const participantes = await ctx.db
      .selectDistinct({ id: usuarios.id })
      .from(usuarios)
      .where(
        and(
          eq(usuarios.ativo, true),
          or(
            eq(usuarios.id, chamado.solicitanteId),
            exists(
              ctx.db
                .select({ um: comentarios.id })
                .from(comentarios)
                .where(
                  and(
                    eq(comentarios.chamadoId, comentario.chamadoId),
                    eq(comentarios.autorId, usuarios.id),
                    eq(comentarios.interno, false),
                  ),
                ),
            ),
          ),
          or(
            ehAdministradorDoProjeto(chamado.projetoId),
            exists(
              ctx.db
                .select({ um: vinculos.usuarioId })
                .from(vinculos)
                .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, chamado.projetoId))),
            ),
          ),
        ),
      );
    for (const p of participantes) destinatarios.add(p.id);
    for (const id of jaAvisados) destinatarios.delete(id);

    await gravarNotificacoes(ctx, destinatarios, {
      projetoId: chamado.projetoId,
      chamadoId: comentario.chamadoId,
      autorId: comentario.autorId,
      tipo: "comentario_publico",
      titulo: `${comentario.autor} comentou no Chamado #${chamado.numero}`,
      detalhe: resumirTexto(comentario.texto),
      link: `/projetos/${chamado.projetoId}/chamados/${comentario.chamadoId}`,
    });
  } catch (erro) {
    console.error(`Falha ao gravar notificação de comentário público no Chamado ${comentario.chamadoId}`, erro);
  }
}

/** Comentário interno: avisa apenas o Time vinculado ao Projeto (nunca chega ao negócio nem por e-mail). */
export async function notificarComentarioInterno(
  ctx: Contexto,
  comentario: { chamadoId: string; autorId: string; autor: string; texto: string },
  jaAvisados = new Set<string>(),
) {
  try {
    const [chamado] = await ctx.db
      .select({ projetoId: chamados.projetoId, numero: chamados.numero })
      .from(chamados)
      .where(eq(chamados.id, comentario.chamadoId));
    if (!chamado) return;

    const destinatarios = new Set<string>();
    for (const id of await usuariosDoProjetoComPapeis(ctx, chamado.projetoId, [
      "gerente",
      "desenvolvedor",
      "administrador",
    ])) {
      destinatarios.add(id);
    }
    for (const id of jaAvisados) destinatarios.delete(id);

    await gravarNotificacoes(ctx, destinatarios, {
      projetoId: chamado.projetoId,
      chamadoId: comentario.chamadoId,
      autorId: comentario.autorId,
      tipo: "comentario_interno",
      titulo: `${comentario.autor} deixou nota interna no Chamado #${chamado.numero}`,
      detalhe: resumirTexto(comentario.texto),
      link: `/projetos/${chamado.projetoId}/chamados/${comentario.chamadoId}`,
    });
  } catch (erro) {
    console.error(`Falha ao gravar notificação de comentário interno no Chamado ${comentario.chamadoId}`, erro);
  }
}

/**
 * Comentário em Item: avisa quem foi citado, o responsável e quem já comentou nele. Não o Time
 * inteiro, como no Comentário interno do Chamado: a conversa é de quem trabalha naquele Item.
 */
export async function notificarComentarioNoItem(
  ctx: Contexto,
  comentario: { itemId: string; autorId: string; autor: string; texto: string },
) {
  try {
    const [item] = await ctx.db
      .select({ projetoId: itens.projetoId, numero: itens.numero, responsavelId: itens.responsavelId })
      .from(itens)
      .where(eq(itens.id, comentario.itemId));
    if (!item) return;

    const usernames = extrairMencoes(comentario.texto);
    const citados = usernames.length
      ? await citadosQuePodemVer(ctx, usernames, item.projetoId, PAPEIS_DO_TIME)
      : new Set<string>();
    const envolvidos = await ctx.db
      .selectDistinct({ id: usuarios.id })
      .from(usuarios)
      .leftJoin(comentarios, and(eq(comentarios.autorId, usuarios.id), eq(comentarios.itemId, comentario.itemId)))
      .where(
        and(
          eq(usuarios.ativo, true),
          inArray(usuarios.papel, PAPEIS_DO_TIME),
          or(isNotNull(comentarios.id), item.responsavelId ? eq(usuarios.id, item.responsavelId) : undefined),
          // quem comentou pode ter sido desvinculado do Projeto depois
          or(
            ehAdministradorDoProjeto(item.projetoId),
            exists(
              ctx.db
                .select({ um: vinculos.usuarioId })
                .from(vinculos)
                .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, item.projetoId))),
            ),
          ),
        ),
      );
    const avisados = new Set(envolvidos.map((pessoa) => pessoa.id).filter((id) => !citados.has(id)));
    citados.delete(comentario.autorId);
    avisados.delete(comentario.autorId);

    const aviso = {
      projetoId: item.projetoId,
      itemId: comentario.itemId,
      autorId: comentario.autorId,
      detalhe: resumirTexto(comentario.texto),
      link: `/projetos/${item.projetoId}/itens/${comentario.itemId}`,
    };
    const codigo = `I-${item.numero}`;
    await gravarNotificacoes(ctx, citados, {
      ...aviso,
      tipo: "mencao",
      titulo: `${comentario.autor} citou você no Item ${codigo}`,
    });
    await gravarNotificacoes(ctx, avisados, {
      ...aviso,
      tipo: "comentario_interno",
      titulo: `${comentario.autor} comentou no Item ${codigo}`,
    });
  } catch (erro) {
    console.error(`Falha ao gravar notificação de comentário no Item ${comentario.itemId}`, erro);
  }
}

/** Avisa o responsável quando um Item é criado ou reatribuído para ele. */
export async function notificarItemAtribuido(
  ctx: Contexto,
  dados: {
    projetoId: string;
    itemId: string;
    chamadoId: string | null;
    titulo: string;
    responsavelId: string;
    autorId: string;
    autor: string;
  },
) {
  if (dados.responsavelId === dados.autorId) return;
  await gravarNotificacoes(ctx, [dados.responsavelId], {
    projetoId: dados.projetoId,
    chamadoId: dados.chamadoId,
    itemId: dados.itemId,
    autorId: dados.autorId,
    tipo: "item_atribuido",
    titulo: `${dados.autor} atribuiu um Item a você`,
    detalhe: resumirTexto(dados.titulo, 140),
    link: `/projetos/${dados.projetoId}/itens/${dados.itemId}`,
  });
}

/** Quantidade de notificações não lidas do usuário (usada no badge do sininho). */
const dataEHoraEmSaoPaulo = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

const NOME_DA_META = { resposta: "primeira resposta", entrega: "entrega" };

/** Meta de atendimento perto do prazo ou estourada: avisa os Gerentes do Projeto. */
export async function notificarMeta(
  ctx: Contexto,
  dados: {
    projetoId: string;
    chamadoId: string;
    numero: number;
    titulo: string;
    meta: "resposta" | "entrega";
    nivel: "perto" | "estourada";
    prazo: Date;
    autorId: string;
  },
) {
  try {
    const gerentes = await usuariosDoProjetoComPapeis(ctx, dados.projetoId, ["gerente"]);
    const prazo = dataEHoraEmSaoPaulo.format(dados.prazo);
    await gravarNotificacoes(ctx, gerentes, {
      projetoId: dados.projetoId,
      chamadoId: dados.chamadoId,
      autorId: dados.autorId,
      tipo: dados.nivel === "perto" ? "meta_perto" : "meta_estourada",
      titulo:
        dados.nivel === "perto"
          ? `Chamado #${dados.numero} perto da meta de ${NOME_DA_META[dados.meta]}`
          : `Chamado #${dados.numero} estourou a meta de ${NOME_DA_META[dados.meta]}`,
      detalhe: `“${resumirTexto(dados.titulo, 120)}”: prazo ${dados.nivel === "perto" ? "em" : "era"} ${prazo}`,
      link: `/projetos/${dados.projetoId}/chamados/${dados.chamadoId}`,
    });
  } catch (erro) {
    console.error(`Falha ao avisar a meta do Chamado ${dados.chamadoId}`, erro);
  }
}

export async function contarNotificacoesNaoLidas(ctx: Contexto, ator: Usuario): Promise<number> {
  const [{ total }] = await ctx.db
    .select({ total: sql<number>`count(*)::int` })
    .from(notificacoes)
    .where(and(eq(notificacoes.usuarioId, ator.id), isNull(notificacoes.lidaEm)));
  return total ?? 0;
}

export async function listarNotificacoes(
  ctx: Contexto,
  ator: Usuario,
  opcoes: { somenteNaoLidas?: boolean; limite?: number } = {},
) {
  const limite = Math.min(Math.max(opcoes.limite ?? 100, 1), 200);
  const [linhas, naoLidas] = await Promise.all([
    ctx.db
      .select({
        id: notificacoes.id,
        tipo: notificacoes.tipo,
        titulo: notificacoes.titulo,
        detalhe: notificacoes.detalhe,
        link: notificacoes.link,
        lidaEm: notificacoes.lidaEm,
        criadoEm: notificacoes.criadoEm,
        projeto: projetos.nome,
        autor: usuarios.nome,
      })
      .from(notificacoes)
      .innerJoin(projetos, eq(projetos.id, notificacoes.projetoId))
      .innerJoin(usuarios, eq(usuarios.id, notificacoes.autorId))
      .where(
        and(
          eq(notificacoes.usuarioId, ator.id),
          opcoes.somenteNaoLidas ? isNull(notificacoes.lidaEm) : undefined,
        ),
      )
      .orderBy(desc(notificacoes.criadoEm), desc(notificacoes.sequencia))
      .limit(limite),
    contarNotificacoesNaoLidas(ctx, ator),
  ]);

  return {
    naoLidas,
    notificacoes: linhas.map((n) => ({ ...n, lida: n.lidaEm !== null })),
  };
}

export async function marcarNotificacaoComoLida(ctx: Contexto, ator: Usuario, notificacaoId: string) {
  if (!ehId(notificacaoId)) return;
  await ctx.db
    .update(notificacoes)
    .set({ lidaEm: ctx.agora() })
    .where(
      and(
        eq(notificacoes.id, notificacaoId),
        eq(notificacoes.usuarioId, ator.id),
        isNull(notificacoes.lidaEm),
      ),
    );
}

export async function marcarNotificacaoComoNaoLida(ctx: Contexto, ator: Usuario, notificacaoId: string) {
  if (!ehId(notificacaoId)) return;
  await ctx.db
    .update(notificacoes)
    .set({ lidaEm: null })
    .where(and(eq(notificacoes.id, notificacaoId), eq(notificacoes.usuarioId, ator.id)));
}

export async function marcarTodasComoLidas(ctx: Contexto, ator: Usuario) {
  await ctx.db
    .update(notificacoes)
    .set({ lidaEm: ctx.agora() })
    .where(and(eq(notificacoes.usuarioId, ator.id), isNull(notificacoes.lidaEm)));
}

/** Marca a notificação como lida (se ainda não estiver) e devolve o destino seguro para navegação. */
export async function abrirNotificacao(ctx: Contexto, ator: Usuario, notificacaoId: string) {
  if (!ehId(notificacaoId)) return null;
  const [linha] = await ctx.db
    .select({ id: notificacoes.id, link: notificacoes.link, lidaEm: notificacoes.lidaEm })
    .from(notificacoes)
    .where(and(eq(notificacoes.id, notificacaoId), eq(notificacoes.usuarioId, ator.id)));
  if (!linha) return null;
  if (!linha.lidaEm) {
    await ctx.db
      .update(notificacoes)
      .set({ lidaEm: ctx.agora() })
      .where(eq(notificacoes.id, linha.id));
  }
  return linha.link;
}

/**
 * Notas da Sprint por e-mail aos Usuários de negócio ativos vinculados ao Projeto. Sprint sem
 * Chamado entregue não envia nada. Cada envio que falha fica no log e não impede os outros.
 */
export async function notificarNotasDaSprint(
  ctx: Contexto,
  dados: { projetoId: string; sprint: string; entregues: ChamadoEntregue[] },
) {
  if (!dados.entregues.length) return;
  try {
    const [projeto] = await ctx.db
      .select({ nome: projetos.nome })
      .from(projetos)
      .where(eq(projetos.id, dados.projetoId));
    const pessoas = await ctx.db
      .select({ nome: usuarios.nome, email: usuarios.email })
      .from(usuarios)
      .innerJoin(vinculos, and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, dados.projetoId)))
      .where(and(eq(usuarios.ativo, true), eq(usuarios.papel, "negocio")));
    const lista = dados.entregues
      .map((chamado) => `- #${chamado.numero} ${chamado.titulo}: ${ctx.urlBase}/projetos/${dados.projetoId}/chamados/${chamado.id}`)
      .join("\n");
    for (const pessoa of pessoas) {
      try {
        await ctx.correio.enviar({
          para: pessoa.email,
          assunto: `${projeto.nome}: o que ficou pronto na ${dados.sprint}`,
          texto: `Olá, ${pessoa.nome}.\n\nA ${dados.sprint} do Projeto ${projeto.nome} terminou. Estes Chamados ficaram prontos para a sua conferência ou já foram concluídos:\n\n${lista}\n\nO resumo também fica na aba Progresso do Projeto:\n${ctx.urlBase}/projetos/${dados.projetoId}/progresso`,
        });
      } catch (erro) {
        console.error(`Falha ao enviar as Notas da ${dados.sprint} para ${pessoa.email}`, erro);
      }
    }
  } catch (erro) {
    console.error(`Falha ao preparar as Notas da ${dados.sprint} do Projeto ${dados.projetoId}`, erro);
  }
}
