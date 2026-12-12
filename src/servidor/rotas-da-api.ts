import { abrirChamado, listarChamados, obterChamado } from "@/casos-de-uso/chamados";
import { comentar } from "@/casos-de-uso/comentarios";
import type { Contexto } from "@/casos-de-uso/contexto";
import { listarBacklog } from "@/casos-de-uso/itens";
import { listarProjetos } from "@/casos-de-uso/projetos";
import { listarSprints } from "@/casos-de-uso/sprints";
import type { TipoDeChamado, Urgencia } from "@/db/esquema";
import { corpoJson, responderDaApi, textoDe } from "./api";

/** As rotas de `/api/v1`, com o contexto injetado para os testes. Os arquivos `route.ts` só as ligam. Veja docs/api.md. */
export const api = {
  listarProjetos: (ctx: Contexto, requisicao: Request) =>
    responderDaApi(ctx, requisicao, {}, async (ator) =>
      (await listarProjetos(ctx, ator)).map((projeto) => ({ id: projeto.id, nome: projeto.nome })),
    ),

  listarChamados: (ctx: Contexto, requisicao: Request, projetoId: string) =>
    responderDaApi(ctx, requisicao, {}, async (ator) => {
      const consulta = new URL(requisicao.url).searchParams;
      const chamados = await listarChamados(ctx, ator, projetoId, {
        status: consulta.get("status") ?? undefined,
        tipo: consulta.get("tipo") ?? undefined,
        busca: consulta.get("busca") ?? undefined,
      });
      return chamados.map((c) => ({
        id: c.id,
        numero: c.numero,
        titulo: c.titulo,
        tipo: c.tipo,
        urgencia: c.urgencia,
        status: c.status,
        solicitante: c.solicitante,
        abertoEm: c.abertoEm,
        previsao: c.previsao,
      }));
    }),

  abrirChamado: (ctx: Contexto, requisicao: Request, projetoId: string) =>
    responderDaApi(ctx, requisicao, { escrita: true, criado: true }, async (ator) => {
      const corpo = await corpoJson(requisicao);
      const { id, numero } = await abrirChamado(ctx, ator, {
        projetoId,
        titulo: textoDe(corpo.titulo),
        descricao: textoDe(corpo.descricao),
        tipo: textoDe(corpo.tipo) as TipoDeChamado,
        urgencia: textoDe(corpo.urgencia) as Urgencia,
      });
      return { id, numero };
    }),

  obterChamado: (ctx: Contexto, requisicao: Request, chamadoId: string) =>
    responderDaApi(ctx, requisicao, {}, async (ator) => {
      const c = await obterChamado(ctx, ator, chamadoId);
      return {
        id: c.id,
        numero: c.numero,
        projetoId: c.projetoId,
        titulo: c.titulo,
        descricao: c.descricao,
        tipo: c.tipo,
        urgencia: c.urgencia,
        status: c.status,
        abertoEm: c.abertoEm,
        previsao: c.previsao,
        itens: c.itens.map((item) => ({ id: item.id, titulo: item.titulo, status: item.status, cancelado: item.cancelado })),
      };
    }),

  comentar: (ctx: Contexto, requisicao: Request, chamadoId: string) =>
    responderDaApi(ctx, requisicao, { escrita: true, criado: true }, async (ator) => {
      const corpo = await corpoJson(requisicao);
      const id = await comentar(ctx, ator, chamadoId, { texto: textoDe(corpo.texto), interno: corpo.interno === true });
      return { id };
    }),

  listarItens: (ctx: Contexto, requisicao: Request, projetoId: string) =>
    responderDaApi(ctx, requisicao, {}, async (ator) => {
      const [backlog, sprints] = await Promise.all([
        listarBacklog(ctx, ator, projetoId),
        listarSprints(ctx, ator, projetoId),
      ]);
      const linhas = [
        ...sprints.flatMap((sprint) => sprint.itens.map((item) => ({ sprint: sprint.nome, item }))),
        ...backlog.map((item) => ({ sprint: null, item })),
      ];
      return linhas.map(({ sprint, item }) => ({
        id: item.id,
        numero: item.numero,
        titulo: item.titulo,
        tipo: item.tipo,
        status: item.status,
        pontos: item.pontos,
        responsavel: item.responsavel,
        sprint,
        chamado: item.chamado && { id: item.chamado.id, numero: item.chamado.numero },
      }));
    }),
};
