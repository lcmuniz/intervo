import { abrirChamado, listarChamados, obterChamado } from "@/casos-de-uso/chamados";
import { comentar } from "@/casos-de-uso/comentarios";
import type { Contexto } from "@/casos-de-uso/contexto";
import { listarBacklog } from "@/casos-de-uso/itens";
import { listarProjetos } from "@/casos-de-uso/projetos";
import { listarSprints } from "@/casos-de-uso/sprints";
import type { TipoDeChamado, Urgencia } from "@/db/esquema";
import type { Usuario } from "@/casos-de-uso/acesso";
import { corpoJson, json, responderDaApi, textoDe } from "./api";

type Metodo = "GET" | "POST" | "PATCH" | "DELETE";

type Rota = {
  metodo: Metodo;
  /** Caminho depois de `/api/v1`, com `:nome` para cada parâmetro, como `/chamados/:chamadoId`. */
  caminho: string;
  /** Responde 201 em vez de 200. */
  criado?: boolean;
  executar: (
    ctx: Contexto,
    ator: Usuario,
    requisicao: Request,
    parametros: Record<string, string>,
    escrita: boolean,
  ) => Promise<unknown>;
};

/**
 * As rotas de `/api/v1`. Cada uma só lê o corpo, chama o caso de uso e devolve um JSON enxuto;
 * as regras e o acesso ficam nos casos de uso. Toda rota que não é GET exige token de escrita.
 * `docs/api.md` precisa listar todas (há um teste que confere).
 */
export const rotas: Rota[] = [
  {
    metodo: "GET",
    caminho: "/eu",
    executar: async (_ctx, ator, _requisicao, _parametros, escrita) => ({
      id: ator.id,
      nome: ator.nome,
      email: ator.email,
      papel: ator.papel,
      escrita,
    }),
  },
  {
    metodo: "GET",
    caminho: "/projetos",
    executar: async (ctx, ator) =>
      (await listarProjetos(ctx, ator)).map((projeto) => ({ id: projeto.id, nome: projeto.nome })),
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/chamados",
    executar: async (ctx, ator, requisicao, { projetoId }) => {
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
    },
  },
  {
    metodo: "POST",
    caminho: "/projetos/:projetoId/chamados",
    criado: true,
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      const { id, numero } = await abrirChamado(ctx, ator, {
        projetoId,
        titulo: textoDe(corpo.titulo),
        descricao: textoDe(corpo.descricao),
        tipo: textoDe(corpo.tipo) as TipoDeChamado,
        urgencia: textoDe(corpo.urgencia) as Urgencia,
      });
      return { id, numero };
    },
  },
  {
    metodo: "GET",
    caminho: "/chamados/:chamadoId",
    executar: async (ctx, ator, _requisicao, { chamadoId }) => {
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
    },
  },
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/comentarios",
    criado: true,
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      const id = await comentar(ctx, ator, chamadoId, { texto: textoDe(corpo.texto), interno: corpo.interno === true });
      return { id };
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/itens",
    executar: async (ctx, ator, _requisicao, { projetoId }) => {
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
    },
  },
];

/** Os parâmetros do padrão, se o caminho casar com ele; senão null. */
function casar(padrao: string, caminho: string): Record<string, string> | null {
  const esperado = padrao.split("/");
  const recebido = caminho.split("/");
  if (esperado.length !== recebido.length) return null;
  const parametros: Record<string, string> = {};
  for (const [i, parte] of esperado.entries()) {
    if (parte.startsWith(":") && recebido[i]) {
      try {
        parametros[parte.slice(1)] = decodeURIComponent(recebido[i]);
      } catch {
        return null;
      }
    } else if (parte !== recebido[i]) return null;
  }
  return parametros;
}

/** Atende qualquer requisição de `/api/v1`: acha a rota da tabela pelo caminho e pelo método. */
export async function responderARotaDaApi(ctx: Contexto, requisicao: Request) {
  const caminho = new URL(requisicao.url).pathname.replace(/^\/api\/v1/, "").replace(/\/$/, "");
  const doCaminho = rotas.flatMap((rota) => {
    const parametros = casar(rota.caminho, caminho);
    return parametros ? [{ rota, parametros }] : [];
  });
  if (!doCaminho.length) return json({ erro: "Rota inexistente." }, 404);
  const escolhida = doCaminho.find(({ rota }) => rota.metodo === requisicao.method);
  if (!escolhida) {
    return json({ erro: "Método não aceito nesta rota." }, 405, { Allow: doCaminho.map(({ rota }) => rota.metodo).join(", ") });
  }
  const { rota, parametros } = escolhida;
  return responderDaApi(ctx, requisicao, { escrita: rota.metodo !== "GET", criado: rota.criado }, (ator, escrita) =>
    rota.executar(ctx, ator, requisicao, parametros, escrita),
  );
}
