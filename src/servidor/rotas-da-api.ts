import { listarAlteracoesDoChamado, listarAlteracoesDoItem } from "@/casos-de-uso/alteracoes";
import { obterAnexo } from "@/casos-de-uso/anexos";
import { configurarAutomacao, listarAutomacoes } from "@/casos-de-uso/automacoes";
import { adicionarBloqueio, removerBloqueio } from "@/casos-de-uso/bloqueios";
import { cancelarChamado } from "@/casos-de-uso/cancelamento";
import { abrirChamado, buscarChamados, editarChamado, listarChamados, obterChamado } from "@/casos-de-uso/chamados";
import {
  comentar,
  comentarNoItem,
  editarComentario,
  listarComentarios,
  listarComentariosDoItem,
  listarPessoasMencionaveis,
} from "@/casos-de-uso/comentarios";
import { repassarChamado } from "@/casos-de-uso/chamado-externo";
import { criarEpico, editarEpico, encerrarEpico, listarEpicos, obterEpico } from "@/casos-de-uso/epicos";
import { aceitarHomologacao, reprovarHomologacao } from "@/casos-de-uso/homologacao";
import { type Contexto, ErroDeNegocio, NaoEncontrado } from "@/casos-de-uso/contexto";
import {
  buscarItens,
  cancelarItem,
  criarItem,
  type DadosDoItem,
  editarItem,
  listarBacklog,
  listarResponsaveisPossiveis,
  type Movimento,
  moverItemNoBacklog,
  obterItem,
} from "@/casos-de-uso/itens";
import {
  arquivarProjeto,
  criarProjeto,
  desarquivarProjeto,
  desvincularUsuario,
  editarProjeto,
  listarProjetos,
  listarProjetosArquivados,
  listarVinculaveis,
  obterProjeto,
  vincularUsuario,
} from "@/casos-de-uso/projetos";
import { mesclarChamado } from "@/casos-de-uso/mesclagem";
import { reabrirChamado } from "@/casos-de-uso/reabertura";
import { configurarMetasDeAtendimento } from "@/casos-de-uso/metas";
import { obterMetricas } from "@/casos-de-uso/metricas";
import {
  listarNotificacoes,
  marcarNotificacaoComoLida,
  marcarNotificacaoComoNaoLida,
  marcarTodasComoLidas,
} from "@/casos-de-uso/notificacoes";
import { obterPainel } from "@/casos-de-uso/painel";
import { configurarLimitesDeParado } from "@/casos-de-uso/parados";
import { obterProgressoDasSprints } from "@/casos-de-uso/progresso";
import { mudarStatusDoItem, obterQuadro } from "@/casos-de-uso/quadro";
import {
  cancelarSprint,
  configurarSprints,
  criarSprint,
  editarDatasDaSprint,
  encerrarSprint,
  iniciarSprint,
  listarSprints,
  moverItemParaSprint,
  obterConfiguracaoDeSprints,
  renomearSprint,
} from "@/casos-de-uso/sprints";
import {
  convidarUsuario,
  desativarUsuario,
  editarUsuario,
  listarUsuarios,
  reativarUsuario,
} from "@/casos-de-uso/usuarios";
import {
  apagarWebhookDeSaida,
  criarWebhookDeSaida,
  gerarNovoSegredoDoWebhookDeSaida,
  listarWebhooksDeSaida,
  reenviarEntrega,
} from "@/casos-de-uso/webhooks-de-saida";
import { aceitarChamado, listarChamadosAguardandoTriagem, recusarChamado } from "@/casos-de-uso/triagem";
import type { Papel, StatusDoItem, TipoDeChamado, TipoDeItem, Urgencia } from "@/db/esquema";
import type { Usuario } from "@/casos-de-uso/acesso";
import { corpoComAnexos, corpoJson, json, responderDaApi, textoDe } from "./api";
import { respostaDeAnexo } from "./resposta-de-anexo";

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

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

// tipo errado vira um id que não existe, e o caso de uso recusa: nunca limpa o campo sem querer
const idOuNulo = (valor: unknown) => (valor === null ? null : typeof valor === "string" ? valor : "invalido");
// número que não é inteiro vira NaN, e o caso de uso recusa
const numeroOuNulo = (valor: unknown) => (valor === null ? null : typeof valor === "number" ? valor : Number.NaN);

/** Os dados do Item no corpo. Campo ausente fica como em `atual` (PATCH); na criação, `atual` é o Item vazio. */
function dadosDoItem(corpo: Record<string, unknown>, atual: DadosDoItem = { titulo: "", descricao: "", tipo: "" as TipoDeItem }) {
  const campo = <K extends keyof DadosDoItem>(nome: K, ler: (valor: unknown) => DadosDoItem[K]) =>
    corpo[nome] === undefined ? atual[nome] : ler(corpo[nome]);
  return {
    titulo: campo("titulo", textoDe),
    descricao: campo("descricao", textoDe),
    tipo: campo("tipo", (valor) => textoDe(valor) as TipoDeItem),
    responsavelId: campo("responsavelId", idOuNulo),
    pontos: campo("pontos", numeroOuNulo),
    chamadoId: campo("chamadoId", idOuNulo),
    epicoId: campo("epicoId", idOuNulo),
  };
}

// número que vem como texto ou some vira NaN, e o caso de uso recusa
const numeroDe = (valor: unknown) => (typeof valor === "number" ? valor : Number.NaN);

/** Ação sem corpo nem resposta: só chama o caso de uso com o id do caminho. */
const acao = (
  caminho: string,
  executar: (ctx: Contexto, ator: Usuario, id: string) => Promise<unknown>,
): Rota => ({
  metodo: "POST",
  caminho,
  executar: async (ctx, ator, _requisicao, parametros) => {
    await executar(ctx, ator, Object.values(parametros)[0]);
    return {};
  },
});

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
      const { corpo, anexos } = await corpoComAnexos(ctx, requisicao);
      const { id, numero } = await abrirChamado(ctx, ator, {
        projetoId,
        titulo: textoDe(corpo.titulo),
        descricao: textoDe(corpo.descricao),
        tipo: textoDe(corpo.tipo) as TipoDeChamado,
        urgencia: textoDe(corpo.urgencia) as Urgencia,
        anexos,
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
        linhaDoTempo: c.linhaDoTempo,
        anexos: c.anexos,
      };
    },
  },
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/comentarios",
    criado: true,
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const { corpo, anexos } = await corpoComAnexos(ctx, requisicao);
      const id = await comentar(ctx, ator, chamadoId, {
        texto: textoDe(corpo.texto),
        interno: corpo.interno === true,
        paraOSolicitante: corpo.paraOSolicitante === true,
        anexos,
      });
      return { id };
    },
  },
  {
    metodo: "PATCH",
    caminho: "/chamados/:chamadoId",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      const atual = await obterChamado(ctx, ator, chamadoId);
      // PATCH: campo ausente fica como está; presente com tipo errado vira "" e o caso de uso recusa
      const campo = (nome: "titulo" | "descricao" | "urgencia") =>
        corpo[nome] === undefined ? atual[nome] : textoDe(corpo[nome]);
      await editarChamado(ctx, ator, chamadoId, {
        titulo: campo("titulo"),
        descricao: campo("descricao"),
        urgencia: campo("urgencia") as Urgencia,
      });
      return {};
    },
  },
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/cancelar",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      await cancelarChamado(ctx, ator, chamadoId, { motivo: textoDe(corpo.motivo) });
      return {};
    },
  },
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/homologacao/aceitar",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      // nota que não é número vira NaN, e o caso de uso recusa
      const nota = corpo.nota === undefined || corpo.nota === null ? null : typeof corpo.nota === "number" ? corpo.nota : Number.NaN;
      await aceitarHomologacao(ctx, ator, chamadoId, { nota, comentario: textoDe(corpo.comentario) });
      return {};
    },
  },
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/homologacao/reprovar",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      await reprovarHomologacao(ctx, ator, chamadoId, { motivo: textoDe(corpo.motivo) });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/chamados/:chamadoId/comentarios",
    executar: (ctx, ator, _requisicao, { chamadoId }) => listarComentarios(ctx, ator, chamadoId),
  },
  {
    metodo: "PATCH",
    caminho: "/comentarios/:comentarioId",
    executar: async (ctx, ator, requisicao, { comentarioId }) => {
      const corpo = await corpoJson(requisicao);
      await editarComentario(ctx, ator, comentarioId, { texto: textoDe(corpo.texto) });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/chamados/:chamadoId/alteracoes",
    executar: (ctx, ator, _requisicao, { chamadoId }) => listarAlteracoesDoChamado(ctx, ator, chamadoId),
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/pessoas-mencionaveis",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarPessoasMencionaveis(ctx, ator, projetoId),
  },
  {
    metodo: "GET",
    caminho: "/busca",
    executar: async (ctx, ator, requisicao) => {
      const termo = new URL(requisicao.url).searchParams.get("q") ?? "";
      const [chamados, itens] = await Promise.all([buscarChamados(ctx, ator, termo), buscarItens(ctx, ator, termo)]);
      return { chamados, itens };
    },
  },
  {
    metodo: "GET",
    caminho: "/triagem",
    executar: (ctx, ator) => listarChamadosAguardandoTriagem(ctx, ator),
  },
  acao("/chamados/:chamadoId/aceitar", aceitarChamado),
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/recusar",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      await recusarChamado(ctx, ator, chamadoId, {
        motivo: textoDe(corpo.motivo),
        duplicadoDeId: textoDe(corpo.duplicadoDeId),
      });
      return {};
    },
  },
  acao("/chamados/:chamadoId/repassar", repassarChamado),
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/mesclar",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      await mesclarChamado(ctx, ator, chamadoId, textoDe(corpo.originalId));
      return {};
    },
  },
  {
    metodo: "POST",
    caminho: "/chamados/:chamadoId/reabrir",
    executar: async (ctx, ator, requisicao, { chamadoId }) => {
      const corpo = await corpoJson(requisicao);
      const novoItem = corpo.novoItem && typeof corpo.novoItem === "object" ? (corpo.novoItem as Record<string, unknown>) : null;
      await reabrirChamado(ctx, ator, chamadoId, {
        itemId: textoDe(corpo.itemId) || undefined,
        novoItem: novoItem
          ? { titulo: textoDe(novoItem.titulo), descricao: textoDe(novoItem.descricao), tipo: textoDe(novoItem.tipo) as TipoDeItem }
          : undefined,
      });
      return {};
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
  {
    metodo: "POST",
    caminho: "/projetos/:projetoId/itens",
    criado: true,
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      const anexoIds = Array.isArray(corpo.anexoIds) ? corpo.anexoIds.map(textoDe) : [];
      const { id, numero } = await criarItem(ctx, ator, { projetoId, ...dadosDoItem(corpo), anexoIds });
      return { id, numero };
    },
  },
  {
    metodo: "GET",
    caminho: "/itens/:itemId",
    executar: (ctx, ator, _requisicao, { itemId }) => obterItem(ctx, ator, itemId),
  },
  {
    metodo: "GET",
    caminho: "/itens/:itemId/comentarios",
    executar: (ctx, ator, _requisicao, { itemId }) => listarComentariosDoItem(ctx, ator, itemId),
  },
  {
    metodo: "POST",
    caminho: "/itens/:itemId/comentarios",
    criado: true,
    executar: async (ctx, ator, requisicao, { itemId }) => {
      const corpo = await corpoJson(requisicao);
      return { id: await comentarNoItem(ctx, ator, itemId, { texto: textoDe(corpo.texto) }) };
    },
  },
  {
    metodo: "PATCH",
    caminho: "/itens/:itemId",
    executar: async (ctx, ator, requisicao, { itemId }) => {
      const corpo = await corpoJson(requisicao);
      const item = await obterItem(ctx, ator, itemId);
      await editarItem(
        ctx,
        ator,
        itemId,
        dadosDoItem(corpo, {
          titulo: item.titulo,
          descricao: item.descricao,
          tipo: item.tipo,
          responsavelId: item.responsavel?.id ?? null,
          pontos: item.pontos,
          chamadoId: item.chamado?.id ?? null,
          epicoId: item.epico?.id ?? null,
        }),
      );
      return {};
    },
  },
  acao("/itens/:itemId/cancelar", cancelarItem),
  {
    metodo: "GET",
    caminho: "/itens/:itemId/alteracoes",
    executar: (ctx, ator, _requisicao, { itemId }) => listarAlteracoesDoItem(ctx, ator, itemId),
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/backlog",
    executar: (ctx, ator, requisicao, { projetoId }) =>
      listarBacklog(ctx, ator, projetoId, new URL(requisicao.url).searchParams.get("epicoId") ?? undefined),
  },
  {
    metodo: "POST",
    caminho: "/itens/:itemId/ordem",
    executar: async (ctx, ator, requisicao, { itemId }) => {
      const corpo = await corpoJson(requisicao);
      await moverItemNoBacklog(ctx, ator, itemId, textoDe(corpo.movimento) as Movimento);
      return {};
    },
  },
  {
    metodo: "POST",
    caminho: "/itens/:itemId/bloqueios",
    executar: async (ctx, ator, requisicao, { itemId }) => {
      const corpo = await corpoJson(requisicao);
      await adicionarBloqueio(ctx, ator, itemId, typeof corpo.numero === "number" ? corpo.numero : Number.NaN);
      return {};
    },
  },
  {
    metodo: "DELETE",
    caminho: "/itens/:itemId/bloqueios/:bloqueadorId",
    executar: async (ctx, ator, _requisicao, { itemId, bloqueadorId }) => {
      await removerBloqueio(ctx, ator, itemId, bloqueadorId);
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/responsaveis",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarResponsaveisPossiveis(ctx, ator, projetoId),
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/epicos",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarEpicos(ctx, ator, projetoId),
  },
  {
    metodo: "POST",
    caminho: "/projetos/:projetoId/epicos",
    criado: true,
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      return criarEpico(ctx, ator, { projetoId, titulo: textoDe(corpo.titulo), descricao: textoDe(corpo.descricao) });
    },
  },
  {
    metodo: "GET",
    caminho: "/epicos/:epicoId",
    executar: (ctx, ator, _requisicao, { epicoId }) => obterEpico(ctx, ator, epicoId),
  },
  {
    metodo: "PATCH",
    caminho: "/epicos/:epicoId",
    executar: async (ctx, ator, requisicao, { epicoId }) => {
      const corpo = await corpoJson(requisicao);
      const atual = await obterEpico(ctx, ator, epicoId);
      await editarEpico(ctx, ator, epicoId, {
        titulo: corpo.titulo === undefined ? atual.titulo : textoDe(corpo.titulo),
        descricao: corpo.descricao === undefined ? atual.descricao : textoDe(corpo.descricao),
      });
      return {};
    },
  },
  acao("/epicos/:epicoId/encerrar", encerrarEpico),
  acao("/epicos/:epicoId/reabrir", (ctx, ator, id) => encerrarEpico(ctx, ator, id, false)),
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/sprints",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarSprints(ctx, ator, projetoId),
  },
  {
    metodo: "POST",
    caminho: "/projetos/:projetoId/sprints",
    criado: true,
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      // sem datas, a Sprint segue a configuração do Projeto, como na tela
      return criarSprint(ctx, ator, {
        projetoId,
        inicio: textoDe(corpo.inicio) || undefined,
        fim: textoDe(corpo.fim) || undefined,
      });
    },
  },
  {
    metodo: "PATCH",
    caminho: "/sprints/:sprintId",
    executar: async (ctx, ator, requisicao, { sprintId }) => {
      const corpo = await corpoJson(requisicao);
      const datas = corpo.inicio !== undefined || corpo.fim !== undefined;
      if (datas && (corpo.inicio === undefined || corpo.fim === undefined)) {
        throw new ErroDeNegocio("Informe início e fim juntos.");
      }
      if (corpo.nome !== undefined) await renomearSprint(ctx, ator, sprintId, { nome: textoDe(corpo.nome) });
      if (datas) await editarDatasDaSprint(ctx, ator, sprintId, { inicio: textoDe(corpo.inicio), fim: textoDe(corpo.fim) });
      return {};
    },
  },
  acao("/sprints/:sprintId/iniciar", iniciarSprint),
  acao("/sprints/:sprintId/encerrar", encerrarSprint),
  acao("/sprints/:sprintId/cancelar", cancelarSprint),
  {
    metodo: "POST",
    caminho: "/itens/:itemId/sprint",
    executar: async (ctx, ator, requisicao, { itemId }) => {
      const corpo = await corpoJson(requisicao);
      // `null` devolve ao Backlog; ausente ou de outro tipo é erro, para não tirar da Sprint por engano
      if (corpo.sprintId !== null && typeof corpo.sprintId !== "string") {
        throw new ErroDeNegocio("Informe sprintId, ou null para o Backlog.");
      }
      await moverItemParaSprint(ctx, ator, itemId, corpo.sprintId);
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/quadro",
    executar: (ctx, ator, requisicao, { projetoId }) =>
      obterQuadro(ctx, ator, projetoId, {
        responsavelId: new URL(requisicao.url).searchParams.get("responsavelId") ?? undefined,
      }),
  },
  {
    metodo: "POST",
    caminho: "/itens/:itemId/status",
    executar: async (ctx, ator, requisicao, { itemId }) => {
      const corpo = await corpoJson(requisicao);
      // mover é permitido mesmo bloqueado; `bloqueadoPor` avisa, como a tela
      return mudarStatusDoItem(ctx, ator, itemId, textoDe(corpo.status) as StatusDoItem);
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/progresso",
    executar: (ctx, ator, _requisicao, { projetoId }) => obterProgressoDasSprints(ctx, ator, projetoId),
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/metricas",
    executar: (ctx, ator, _requisicao, { projetoId }) => obterMetricas(ctx, ator, projetoId),
  },
  {
    metodo: "GET",
    caminho: "/painel",
    executar: (ctx, ator) => obterPainel(ctx, ator),
  },
  {
    metodo: "POST",
    caminho: "/projetos",
    criado: true,
    executar: async (ctx, ator, requisicao) => {
      const corpo = await corpoJson(requisicao);
      return criarProjeto(ctx, ator, {
        nome: textoDe(corpo.nome),
        descricao: textoDe(corpo.descricao),
        publico: corpo.publico === true,
      });
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/arquivados",
    executar: (ctx, ator) => listarProjetosArquivados(ctx, ator),
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId",
    executar: (ctx, ator, _requisicao, { projetoId }) => obterProjeto(ctx, ator, projetoId),
  },
  {
    metodo: "PATCH",
    caminho: "/projetos/:projetoId",
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      const atual = await obterProjeto(ctx, ator, projetoId);
      await editarProjeto(ctx, ator, projetoId, {
        nome: corpo.nome === undefined ? atual.nome : textoDe(corpo.nome),
        descricao: corpo.descricao === undefined ? atual.descricao : textoDe(corpo.descricao),
        publico: corpo.publico === undefined ? undefined : corpo.publico === true,
      });
      return {};
    },
  },
  acao("/projetos/:projetoId/arquivar", arquivarProjeto),
  acao("/projetos/:projetoId/desarquivar", desarquivarProjeto),
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/vinculaveis",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarVinculaveis(ctx, ator, projetoId),
  },
  {
    metodo: "POST",
    caminho: "/projetos/:projetoId/vinculos",
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      await vincularUsuario(ctx, ator, { projetoId, usuarioId: textoDe(corpo.usuarioId) });
      return {};
    },
  },
  {
    metodo: "DELETE",
    caminho: "/projetos/:projetoId/vinculos/:usuarioId",
    executar: async (ctx, ator, _requisicao, { projetoId, usuarioId }) => {
      await desvincularUsuario(ctx, ator, { projetoId, usuarioId });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/usuarios",
    executar: (ctx, ator) => listarUsuarios(ctx, ator),
  },
  {
    metodo: "POST",
    caminho: "/usuarios",
    criado: true,
    executar: async (ctx, ator, requisicao) => {
      const corpo = await corpoJson(requisicao);
      // convidar de novo quem não aceitou reenvia o convite, como na tela
      return convidarUsuario(ctx, ator, {
        email: textoDe(corpo.email),
        nome: textoDe(corpo.nome),
        username: textoDe(corpo.username) || undefined,
        papel: textoDe(corpo.papel) as Papel,
      });
    },
  },
  {
    metodo: "PATCH",
    caminho: "/usuarios/:usuarioId",
    executar: async (ctx, ator, requisicao, { usuarioId }) => {
      const corpo = await corpoJson(requisicao);
      const atual = (await listarUsuarios(ctx, ator)).find((usuario) => usuario.id === usuarioId);
      if (!atual) throw new NaoEncontrado("Usuário");
      const campo = (nome: "email" | "username" | "nome" | "papel") =>
        corpo[nome] === undefined ? atual[nome] : textoDe(corpo[nome]);
      await editarUsuario(ctx, ator, usuarioId, {
        email: campo("email"),
        username: campo("username"),
        nome: campo("nome"),
        papel: campo("papel") as Papel,
      });
      return {};
    },
  },
  acao("/usuarios/:usuarioId/desativar", desativarUsuario),
  acao("/usuarios/:usuarioId/reativar", reativarUsuario),
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/configuracoes/sprints",
    executar: (ctx, ator, _requisicao, { projetoId }) => obterConfiguracaoDeSprints(ctx, ator, projetoId),
  },
  {
    metodo: "PUT",
    caminho: "/projetos/:projetoId/configuracoes/sprints",
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      await configurarSprints(ctx, ator, projetoId, {
        duracaoEmSemanas: numeroDe(corpo.duracaoEmSemanas),
        diaDeInicio: numeroDe(corpo.diaDeInicio),
      });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/configuracoes/limites-de-parado",
    executar: async (ctx, ator, _requisicao, { projetoId }) => (await obterProjeto(ctx, ator, projetoId)).limitesDeParado,
  },
  {
    metodo: "PUT",
    caminho: "/projetos/:projetoId/configuracoes/limites-de-parado",
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      await configurarLimitesDeParado(ctx, ator, projetoId, {
        entrada: numeroDe(corpo.entrada),
        homologacao: numeroDe(corpo.homologacao),
      });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/configuracoes/metas",
    executar: async (ctx, ator, _requisicao, { projetoId }) => (await obterProjeto(ctx, ator, projetoId)).metasDeAtendimento,
  },
  {
    metodo: "PUT",
    caminho: "/projetos/:projetoId/configuracoes/metas",
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      const meta = (urgencia: Urgencia) => {
        const valor = corpo[urgencia] && typeof corpo[urgencia] === "object" ? (corpo[urgencia] as Record<string, unknown>) : {};
        return { resposta: numeroDe(valor.resposta), entrega: numeroDe(valor.entrega) };
      };
      await configurarMetasDeAtendimento(ctx, ator, projetoId, { alta: meta("alta"), media: meta("media"), baixa: meta("baixa") });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/automacoes",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarAutomacoes(ctx, ator, projetoId),
  },
  {
    metodo: "PUT",
    caminho: "/projetos/:projetoId/automacoes/:regra",
    executar: async (ctx, ator, requisicao, { projetoId, regra }) => {
      const corpo = await corpoJson(requisicao);
      const parametros = corpo.parametros && typeof corpo.parametros === "object" ? corpo.parametros : {};
      await configurarAutomacao(ctx, ator, projetoId, regra, {
        ligada: corpo.ligada === true,
        parametros: Object.fromEntries(Object.entries(parametros).map(([nome, valor]) => [nome, numeroDe(valor)])),
      });
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/projetos/:projetoId/webhooks",
    executar: (ctx, ator, _requisicao, { projetoId }) => listarWebhooksDeSaida(ctx, ator, projetoId),
  },
  {
    metodo: "POST",
    caminho: "/projetos/:projetoId/webhooks",
    criado: true,
    executar: async (ctx, ator, requisicao, { projetoId }) => {
      const corpo = await corpoJson(requisicao);
      const eventos = Array.isArray(corpo.eventos) ? corpo.eventos.map(textoDe) : [];
      return { id: await criarWebhookDeSaida(ctx, ator, { projetoId, url: textoDe(corpo.url), eventos }) };
    },
  },
  acao("/webhooks/:webhookId/segredo", gerarNovoSegredoDoWebhookDeSaida),
  {
    metodo: "DELETE",
    caminho: "/webhooks/:webhookId",
    executar: async (ctx, ator, _requisicao, { webhookId }) => {
      await apagarWebhookDeSaida(ctx, ator, webhookId);
      return {};
    },
  },
  acao("/entregas/:entregaId/reenviar", reenviarEntrega),
  {
    metodo: "GET",
    caminho: "/notificacoes",
    executar: (ctx, ator, requisicao) => {
      const consulta = new URL(requisicao.url).searchParams;
      return listarNotificacoes(ctx, ator, {
        somenteNaoLidas: consulta.get("naoLidas") === "true",
        limite: Number(consulta.get("limite")) || undefined,
      });
    },
  },
  acao("/notificacoes/:notificacaoId/lida", marcarNotificacaoComoLida),
  acao("/notificacoes/:notificacaoId/nao-lida", marcarNotificacaoComoNaoLida),
  {
    metodo: "POST",
    caminho: "/notificacoes/lidas",
    executar: async (ctx, ator) => {
      await marcarTodasComoLidas(ctx, ator);
      return {};
    },
  },
  {
    metodo: "GET",
    caminho: "/anexos/:anexoId",
    executar: async (ctx, ator, _requisicao, { anexoId }) => respostaDeAnexo(await obterAnexo(ctx, ator, anexoId)),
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
