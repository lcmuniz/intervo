import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, listarChamados, obterChamado } from "./chamados";
import { comentar } from "./comentarios";
import { AcessoNegado } from "./contexto";
import { reprovarHomologacao } from "./homologacao";
import {
  avaliarMetas,
  avisarMetasDeAtendimento,
  configurarMetasDeAtendimento,
  type DadosParaMetas,
  type MetasDeAtendimento,
} from "./metas";
import { listarNotificacoes } from "./notificacoes";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";
import { aceitarChamado } from "./triagem";

const { ctx, enviados, avancarHoras } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, item } = cenario(ctx, administrador);

const PADRAO: MetasDeAtendimento = {
  alta: { resposta: 4, entrega: 72 },
  media: { resposta: 24, entrega: 240 },
  baixa: { resposta: 72, entrega: 720 },
};

const hora = (h: number) => new Date(Date.UTC(2026, 0, 5, h));

const dados = (parcial: Partial<DadosParaMetas>): DadosParaMetas => ({
  abertoEm: hora(0),
  urgencia: "alta",
  status: "aberto",
  eventos: [{ em: hora(0), statusAnterior: null, statusNovo: "aberto" }],
  primeiraRespostaPorComentario: null,
  ...parcial,
});

test("sem resposta, a meta fica no prazo, perto a 80% e estourada depois do prazo", () => {
  expect(avaliarMetas(dados({}), PADRAO, hora(3)).resposta?.estado).toBe("no_prazo");
  expect(avaliarMetas(dados({}), PADRAO, new Date(hora(3).getTime() + 12 * 60_000)).resposta?.estado).toBe(
    "perto",
  );
  expect(avaliarMetas(dados({}), PADRAO, hora(5)).resposta).toEqual({
    estado: "estourada",
    inicio: hora(0),
    prazo: hora(4),
  });
});

test("a primeira resposta é a Triagem ou o comentário do Time, o que vier antes", () => {
  const triadoTarde = dados({
    status: "em_analise",
    eventos: [
      { em: hora(0), statusAnterior: null, statusNovo: "aberto" },
      { em: hora(6), statusAnterior: "aberto", statusNovo: "em_analise" },
    ],
  });
  expect(avaliarMetas(triadoTarde, PADRAO, hora(7)).resposta?.estado).toBe("fora");
  expect(
    avaliarMetas({ ...triadoTarde, primeiraRespostaPorComentario: hora(2) }, PADRAO, hora(7)).resposta?.estado,
  ).toBe("cumprida");
});

test("a reprovação recomeça a contagem de entrega; Em homologação a encerra", () => {
  const eventos = [
    { em: hora(0), statusAnterior: null, statusNovo: "aberto" },
    { em: hora(1), statusAnterior: "aberto", statusNovo: "em_analise" },
    { em: hora(10), statusAnterior: "em_desenvolvimento", statusNovo: "em_homologacao" },
  ];
  const entregue = avaliarMetas(dados({ status: "em_homologacao", eventos }), PADRAO, hora(100));
  expect(entregue.entrega?.estado).toBe("cumprida");

  const reprovado = dados({
    status: "em_desenvolvimento",
    eventos: [...eventos, { em: hora(80), statusAnterior: "em_homologacao", statusNovo: "em_desenvolvimento" }],
  });
  expect(avaliarMetas(reprovado, PADRAO, hora(100)).entrega).toEqual({
    estado: "no_prazo",
    inicio: hora(80),
    prazo: hora(152),
  });
});

test("Recusado e Cancelado não têm meta pendente; o que já terminou continua valendo", () => {
  const cancelado = dados({
    status: "cancelado",
    eventos: [
      { em: hora(0), statusAnterior: null, statusNovo: "aberto" },
      { em: hora(1), statusAnterior: "aberto", statusNovo: "cancelado" },
    ],
  });
  expect(avaliarMetas(cancelado, PADRAO, hora(10))).toEqual({ resposta: null, entrega: null });

  const recusado = dados({
    status: "recusado",
    eventos: [
      { em: hora(0), statusAnterior: null, statusNovo: "aberto" },
      { em: hora(1), statusAnterior: "aberto", statusNovo: "recusado" },
    ],
  });
  expect(avaliarMetas(recusado, PADRAO, hora(10))).toMatchObject({
    resposta: { estado: "cumprida" },
    entrega: null,
  });
});

async function chamadoAlto(solicitante: Usuario, projetoId: string) {
  const { id } = await abrirChamado(ctx, solicitante, {
    projetoId,
    titulo: "Erro ao emitir guia",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });
  return id;
}

test("o Gerente do Projeto é avisado uma vez perto do prazo e uma vez ao estourar", async () => {
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, davi, nina);
  await chamadoAlto(nina, projeto.id);

  avancarHoras(3);
  expect(await avisarMetasDeAtendimento(ctx)).toBe(0);
  avancarHoras(0.25);
  expect(await avisarMetasDeAtendimento(ctx)).toBe(1);
  expect(await avisarMetasDeAtendimento(ctx)).toBe(0);
  avancarHoras(1);
  expect(await avisarMetasDeAtendimento(ctx)).toBe(1);

  const avisos = (await listarNotificacoes(ctx, gil)).notificacoes.filter((n) => n.tipo.startsWith("meta_"));
  expect(avisos.map((n) => n.titulo)).toEqual([
    "Chamado #1 estourou a meta de primeira resposta",
    "Chamado #1 perto da meta de primeira resposta",
  ]);
  expect((await listarNotificacoes(ctx, davi)).notificacoes.filter((n) => n.tipo.startsWith("meta_"))).toEqual([]);
});

test("duas execuções simultâneas dão um aviso só", async () => {
  const gil = await gerente("Gil");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, nina);
  await chamadoAlto(nina, projeto.id);
  avancarHoras(5);

  const avisos = await Promise.all([avisarMetasDeAtendimento(ctx), avisarMetasDeAtendimento(ctx)]);

  expect(avisos[0] + avisos[1]).toBe(1);
  const notificacoes = (await listarNotificacoes(ctx, gil)).notificacoes;
  expect(notificacoes.filter((n) => n.tipo === "meta_estourada")).toHaveLength(1);
});

test("a reprovação reinicia a meta de entrega, que pode avisar de novo", async () => {
  const admin = await administrador();
  const gil = await gerente("Gil");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, nina);
  const chamadoId = await chamadoAlto(nina, projeto.id);
  await aceitarChamado(ctx, admin, chamadoId);
  const itemId = await item(projeto.id, "Corrigir tela", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  avancarHoras(80);
  await mudarStatusDoItem(ctx, admin, itemId, "concluido");
  expect((await obterChamado(ctx, gil, chamadoId)).metas?.entrega?.estado).toBe("fora");

  await reprovarHomologacao(ctx, nina, chamadoId, { motivo: "Ainda em branco." });

  const metas = (await obterChamado(ctx, gil, chamadoId)).metas;
  expect(metas?.entrega).toMatchObject({ estado: "no_prazo", inicio: ctx.agora() });
});

test("o negócio vê só dentro ou fora do prazo, e a lista filtra os fora do prazo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const atrasado = await chamadoAlto(nina, projeto.id);
  avancarHoras(5);
  const recente = await chamadoAlto(nina, projeto.id);
  await comentar(ctx, davi, recente, { texto: "Vamos olhar." });

  expect(await obterChamado(ctx, nina, atrasado)).toMatchObject({ prazo: "fora", metas: null });
  expect(await obterChamado(ctx, nina, recente)).toMatchObject({ prazo: "dentro" });
  expect((await obterChamado(ctx, davi, recente)).metas?.resposta?.estado).toBe("cumprida");
  const fora = await listarChamados(ctx, nina, projeto.id, { foraDoPrazo: true });
  expect(fora.map((c) => c.id)).toEqual([atrasado]);
});

test("só Administrador e Gerente configuram as metas, com valores válidos", async () => {
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, davi, nina);
  const metas = { ...PADRAO, alta: { resposta: 2, entrega: 48 } };

  await expect(configurarMetasDeAtendimento(ctx, davi, projeto.id, metas)).rejects.toThrow(AcessoNegado);
  await expect(
    configurarMetasDeAtendimento(ctx, gil, projeto.id, { ...PADRAO, alta: { resposta: 0, entrega: 48 } }),
  ).rejects.toThrow(/de 1 a/);
  await expect(
    configurarMetasDeAtendimento(ctx, gil, projeto.id, { ...PADRAO, alta: { resposta: 10, entrega: 5 } }),
  ).rejects.toThrow(/menor/);
  await configurarMetasDeAtendimento(ctx, gil, projeto.id, metas);

  const chamadoId = await chamadoAlto(nina, projeto.id);
  expect((await obterChamado(ctx, gil, chamadoId)).metas?.resposta?.prazo).toEqual(
    new Date(ctx.agora().getTime() + 2 * 60 * 60 * 1000),
  );
});
