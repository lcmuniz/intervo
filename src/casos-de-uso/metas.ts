import { and, asc, eq, inArray, isNull, min, notInArray } from "drizzle-orm";
import type { Conexao } from "@/db";
import {
  avisosDeMeta,
  chamados,
  comentarios,
  eventosDoChamado,
  projetos,
  type Urgencia,
  usuarios,
} from "@/db/esquema";
import { exigirGestor, PAPEIS_DO_TIME, type Usuario, usuarioDoSistema } from "./acesso";
import { type Contexto, ErroDeNegocio } from "./contexto";
import type { StatusDoChamado } from "./derivacao";
import { exigirTimeEmProjetoAtivo } from "./itens";
import { notificarMeta } from "./notificacoes";
import { carregarStatus } from "./status-do-chamado";

/** Horas corridas até a primeira resposta e até a entrega, por Urgência. */
export type MetasDeAtendimento = Record<Urgencia, { resposta: number; entrega: number }>;

export type QualMeta = "resposta" | "entrega";

/**
 * cumprida e fora: a meta terminou, dentro ou depois do prazo. no_prazo, perto (80% do prazo
 * passado) e estourada: a contagem segue.
 */
export type EstadoDaMeta = "cumprida" | "fora" | "no_prazo" | "perto" | "estourada";

export type SituacaoDaMeta = { estado: EstadoDaMeta; inicio: Date; prazo: Date };

export const LIMITE_MAXIMO_DA_META_EM_HORAS = 24 * 365;
const UMA_HORA_MS = 60 * 60 * 1000;
const FRACAO_PERTO = 0.8;

const ENCERRADOS: StatusDoChamado[] = ["recusado", "cancelado"];
const ENTREGUES = ["em_homologacao", "concluido"];

export const metasDoProjeto = (projeto: typeof projetos.$inferSelect): MetasDeAtendimento => ({
  alta: { resposta: projeto.horasDeRespostaAlta, entrega: projeto.horasDeEntregaAlta },
  media: { resposta: projeto.horasDeRespostaMedia, entrega: projeto.horasDeEntregaMedia },
  baixa: { resposta: projeto.horasDeRespostaBaixa, entrega: projeto.horasDeEntregaBaixa },
});

type EventoDeStatus = { em: Date; statusAnterior: string | null; statusNovo: string | null };

export type DadosParaMetas = {
  abertoEm: Date;
  urgencia: Urgencia;
  status: StatusDoChamado;
  /** Eventos de status do Chamado, do mais antigo ao mais novo. */
  eventos: EventoDeStatus[];
  /** O primeiro Comentário público de alguém do Time, se houver. */
  primeiraRespostaPorComentario: Date | null;
};

function situacao(inicio: Date, fim: Date | null, horas: number, agora: Date): SituacaoDaMeta {
  const prazo = new Date(inicio.getTime() + horas * UMA_HORA_MS);
  if (fim) return { estado: fim <= prazo ? "cumprida" : "fora", inicio, prazo };
  const decorrido = agora.getTime() - inicio.getTime();
  const estado =
    decorrido > horas * UMA_HORA_MS
      ? "estourada"
      : decorrido >= horas * UMA_HORA_MS * FRACAO_PERTO
        ? "perto"
        : "no_prazo";
  return { estado, inicio, prazo };
}

/**
 * Regra das Metas de atendimento, sem banco. Ambas contam da abertura, em horas corridas.
 * A primeira resposta é o primeiro Comentário público do Time ou a saída de Aberto pela Triagem,
 * o que vier antes. A entrega é a chegada a Em homologação; quando o Chamado volta ao trabalho
 * (reprovação ou Reabertura), a contagem de entrega recomeça dali. Recusado e Cancelado não têm
 * meta pendente: uma meta ainda aberta deixa de existir.
 */
export function avaliarMetas(dados: DadosParaMetas, metas: MetasDeAtendimento, agora: Date) {
  const encerrado = ENCERRADOS.includes(dados.status);
  const meta = metas[dados.urgencia];

  const triagem = dados.eventos.find((e) => e.statusAnterior === "aberto" && e.statusNovo !== "cancelado");
  const candidatos = [triagem?.em, dados.primeiraRespostaPorComentario].filter((d): d is Date => !!d);
  const respondidoEm = candidatos.length ? new Date(Math.min(...candidatos.map((d) => d.getTime()))) : null;

  let inicioDaEntrega = dados.abertoEm;
  let entregueEm: Date | null = null;
  for (const evento of dados.eventos) {
    const chega = ENTREGUES.includes(evento.statusNovo ?? "");
    const sai = ENTREGUES.includes(evento.statusAnterior ?? "");
    if (chega && !entregueEm) entregueEm = evento.em;
    if (sai && !chega) {
      inicioDaEntrega = evento.em;
      entregueEm = null;
    }
  }

  return {
    resposta:
      respondidoEm || !encerrado ? situacao(dados.abertoEm, respondidoEm, meta.resposta, agora) : null,
    entrega: entregueEm || !encerrado ? situacao(inicioDaEntrega, entregueEm, meta.entrega, agora) : null,
  };
}

export type MetasDoChamado = ReturnType<typeof avaliarMetas>;

/** O que o negócio vê: fora do prazo se alguma meta passou do prazo, dentro se há meta e nenhuma passou. */
export function prazoDoChamado(metas: MetasDoChamado): "dentro" | "fora" | null {
  const situacoes = [metas.resposta, metas.entrega].filter((s) => s !== null);
  if (!situacoes.length) return null;
  return situacoes.some((s) => s.estado === "fora" || s.estado === "estourada") ? "fora" : "dentro";
}

/** O que pede atenção do Time: alguma meta em aberto estourada ou, senão, perto do prazo. */
export function alertaDeMeta(metas: MetasDoChamado): "perto" | "estourada" | null {
  const estados = [metas.resposta?.estado, metas.entrega?.estado];
  return estados.includes("estourada") ? "estourada" : estados.includes("perto") ? "perto" : null;
}

/** Eventos de status e primeira resposta por comentário de cada Chamado, para `avaliarMetas`. */
export async function carregarDadosParaMetas(conexao: Conexao, chamadoIds: string[]) {
  const eventos = new Map<string, EventoDeStatus[]>();
  const respostas = new Map<string, Date>();
  if (!chamadoIds.length) return { eventos, respostas };
  const [linhas, comentados] = await Promise.all([
    conexao
      .select({
        chamadoId: eventosDoChamado.chamadoId,
        em: eventosDoChamado.em,
        statusAnterior: eventosDoChamado.statusAnterior,
        statusNovo: eventosDoChamado.statusNovo,
      })
      .from(eventosDoChamado)
      .where(and(inArray(eventosDoChamado.chamadoId, chamadoIds), eq(eventosDoChamado.tipo, "status")))
      .orderBy(asc(eventosDoChamado.sequencia)),
    conexao
      .select({ chamadoId: comentarios.chamadoId, em: min(comentarios.criadoEm) })
      .from(comentarios)
      .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
      .where(
        and(
          inArray(comentarios.chamadoId, chamadoIds),
          eq(comentarios.interno, false),
          inArray(usuarios.papel, PAPEIS_DO_TIME),
        ),
      )
      .groupBy(comentarios.chamadoId),
  ]);
  for (const { chamadoId, ...evento } of linhas) {
    eventos.set(chamadoId, [...(eventos.get(chamadoId) ?? []), evento]);
  }
  for (const { chamadoId, em } of comentados) if (chamadoId && em) respostas.set(chamadoId, em);
  return { eventos, respostas };
}

/** Avalia as metas de vários Chamados de uma vez. */
export async function avaliarMetasDosChamados(
  conexao: Conexao,
  lista: { id: string; abertoEm: Date; urgencia: Urgencia; status: StatusDoChamado }[],
  metas: MetasDeAtendimento,
  agora: Date,
) {
  const { eventos, respostas } = await carregarDadosParaMetas(
    conexao,
    lista.map((c) => c.id),
  );
  return new Map(
    lista.map((c) => [
      c.id,
      avaliarMetas(
        { ...c, eventos: eventos.get(c.id) ?? [], primeiraRespostaPorComentario: respostas.get(c.id) ?? null },
        metas,
        agora,
      ),
    ]),
  );
}

/** Só Administrador e Gerente do Projeto mudam as metas, como os limites de Chamado parado. */
export async function configurarMetasDeAtendimento(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  metas: MetasDeAtendimento,
) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  for (const { resposta, entrega } of Object.values(metas)) {
    for (const valor of [resposta, entrega]) {
      if (!Number.isInteger(valor) || valor < 1 || valor > LIMITE_MAXIMO_DA_META_EM_HORAS) {
        throw new ErroDeNegocio(
          `As metas devem ser números inteiros de 1 a ${LIMITE_MAXIMO_DA_META_EM_HORAS} horas.`,
        );
      }
    }
    if (entrega < resposta) {
      throw new ErroDeNegocio("A meta de entrega não pode ser menor que a de primeira resposta.");
    }
  }
  await ctx.db
    .update(projetos)
    .set({
      horasDeRespostaAlta: metas.alta.resposta,
      horasDeEntregaAlta: metas.alta.entrega,
      horasDeRespostaMedia: metas.media.resposta,
      horasDeEntregaMedia: metas.media.entrega,
      horasDeRespostaBaixa: metas.baixa.resposta,
      horasDeEntregaBaixa: metas.baixa.entrega,
    })
    .where(eq(projetos.id, projetoId));
}

const SISTEMA = { email: "sistema@intervo.invalid", username: "sistema", nome: "Intervo" };

/**
 * Avisa os Gerentes de cada Projeto ativo sobre metas perto do prazo (80%) ou estouradas.
 * Cada aviso sai uma vez por Chamado, meta, nível e início da contagem, mesmo com duas
 * execuções simultâneas: a chave de `avisos_de_meta` decide quem avisa. Agende de hora em hora.
 * Devolve quantos avisos foram dados.
 */
export async function avisarMetasDeAtendimento(ctx: Contexto) {
  // homologadoEm preenchido equivale a Concluído: comRecalculo o apaga quando o Chamado volta a ter trabalho
  const candidatos = await ctx.db
    .select({
      id: chamados.id,
      numero: chamados.numero,
      titulo: chamados.titulo,
      abertoEm: chamados.abertoEm,
      urgencia: chamados.urgencia,
      projeto: projetos,
    })
    .from(chamados)
    .innerJoin(projetos, eq(projetos.id, chamados.projetoId))
    .where(
      and(
        isNull(projetos.arquivadoEm),
        notInArray(chamados.situacao, ["recusado", "cancelado"]),
        isNull(chamados.homologadoEm),
      ),
    );
  if (!candidatos.length) return 0;

  const agora = ctx.agora();
  const status = await carregarStatus(ctx.db, candidatos.map((c) => c.id));
  const { eventos, respostas } = await carregarDadosParaMetas(ctx.db, candidatos.map((c) => c.id));
  // um usuário de sistema por Organização
  const sistemas = new Map<string, Promise<Usuario>>();
  const sistemaDa = (organizacaoId: string) => {
    if (!sistemas.has(organizacaoId)) sistemas.set(organizacaoId, usuarioDoSistema(ctx, organizacaoId, SISTEMA));
    return sistemas.get(organizacaoId)!;
  };
  let avisos = 0;

  for (const chamado of candidatos) {
    const metas = avaliarMetas(
      {
        ...chamado,
        status: status.get(chamado.id)!.status,
        eventos: eventos.get(chamado.id) ?? [],
        primeiraRespostaPorComentario: respostas.get(chamado.id) ?? null,
      },
      metasDoProjeto(chamado.projeto),
      agora,
    );
    for (const meta of ["resposta", "entrega"] as const) {
      const situacaoDaMeta = metas[meta];
      if (situacaoDaMeta?.estado !== "perto" && situacaoDaMeta?.estado !== "estourada") continue;
      const nivel = situacaoDaMeta.estado;
      const gravados = await ctx.db
        .insert(avisosDeMeta)
        .values({ chamadoId: chamado.id, meta, nivel, inicio: situacaoDaMeta.inicio })
        .onConflictDoNothing()
        .returning({ chamadoId: avisosDeMeta.chamadoId });
      if (!gravados.length) continue;
      await notificarMeta(ctx, {
        projetoId: chamado.projeto.id,
        chamadoId: chamado.id,
        numero: chamado.numero,
        titulo: chamado.titulo,
        meta,
        nivel,
        prazo: situacaoDaMeta.prazo,
        autorId: (await sistemaDa(chamado.projeto.organizacaoId)).id,
      });
      avisos++;
    }
  }
  return avisos;
}
