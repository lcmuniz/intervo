import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { entregasDeWebhook } from "@/db/esquema";
import { obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import {
  gerarSegredoDoWebhook,
  itensCitados,
  obterSegredoDoWebhook,
  receberWebhookDeGit,
} from "./integracao-git";
import { cancelarItem, obterItem } from "./itens";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados, avancarDias } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

/** Projeto com integração ligada e uma Sprint ativa com um Item vinculado a um Chamado. */
async function montar() {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const itemId = await item(projeto.id, "Corrigir tela", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await gerarSegredoDoWebhook(ctx, admin, projeto.id);
  const segredo = (await obterSegredoDoWebhook(ctx, admin, projeto.id))!;
  const { numero } = await obterItem(ctx, admin, itemId);
  return { admin, nina, davi, projeto, chamadoId, itemId, numero, segredo };
}

function doGitHub(segredo: string, payload: object, entrega = crypto.randomUUID()) {
  const corpo = JSON.stringify(payload);
  const cabecalhos = new Headers({
    "x-github-event": "pull_request",
    "x-github-delivery": entrega,
    "x-hub-signature-256": `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`,
  });
  return { cabecalhos, corpo };
}

const pr = (action: string, titulo: string, extra: object = {}) => ({
  action,
  pull_request: { number: 12, title: titulo, body: null, draft: false, merged: false, user: { login: "davi" }, ...extra },
});

test("Itens ganham número sequencial por Projeto, citável como I-N", async () => {
  const projeto = await projetoCom("Portal");
  const outro = await projetoCom("Intranet");
  const admin = await administrador();
  const ids = [await item(projeto.id, "A"), await item(projeto.id, "B"), await item(outro.id, "C")];
  const numeros = await Promise.all(ids.map(async (id) => (await obterItem(ctx, admin, id)).numero));
  expect(numeros).toEqual([1, 2, 1]);
});

test.each([
  ["Corrige I-42 e i-7", [42, 7]],
  ["Fecha I-3, I-3 e (I-12)", [3, 12]],
  ["WI-5 e I-5a e AI-9 não contam", []],
])("itensCitados(%j)", (texto, esperado) => {
  expect(itensCitados(texto)).toEqual(esperado);
});

test("PR aberta leva o Item a Em revisão e a mergeada leva a Concluído, recalculando o Chamado", async () => {
  const { nina, projeto, chamadoId, itemId, numero, segredo, admin } = await montar();

  const aberta = doGitHub(segredo, pr("opened", `Corrige tela (I-${numero})`));
  expect(await receberWebhookDeGit(ctx, projeto.id, aberta.cabecalhos, aberta.corpo)).toEqual({
    status: 200,
    mensagem: `Itens movidos: I-${numero}.`,
  });
  expect((await obterItem(ctx, admin, itemId)).status).toBe("em_revisao");

  const mergeada = doGitHub(segredo, pr("closed", `Corrige tela (I-${numero})`, { merged: true }));
  await receberWebhookDeGit(ctx, projeto.id, mergeada.cabecalhos, mergeada.corpo);
  expect((await obterItem(ctx, admin, itemId)).status).toBe("concluido");

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado.status).toBe("em_homologacao");
  // login do payload não prova quem é a pessoa: a mudança é da Integração, com a PR no detalhe
  expect(chamado.linhaDoTempo.at(-1)).toMatchObject({
    statusNovo: "em_homologacao",
    autor: "Integração",
    detalhe: "Pull request #12 de @davi",
  });
});

test("PR fechada sem merge, rascunho ou evento de outro tipo não mudam nada", async () => {
  const { projeto, itemId, numero, segredo, admin } = await montar();
  for (const payload of [pr("closed", `I-${numero}`), pr("opened", `I-${numero}`, { draft: true })]) {
    const { cabecalhos, corpo } = doGitHub(segredo, payload);
    expect((await receberWebhookDeGit(ctx, projeto.id, cabecalhos, corpo)).status).toBe(200);
  }
  expect((await obterItem(ctx, admin, itemId)).status).toBe("a_fazer");
});

test("assinatura errada, Projeto sem integração ou id inválido são recusados", async () => {
  const { projeto, numero } = await montar();
  const outro = await projetoCom("Intranet");
  const { cabecalhos, corpo } = doGitHub("segredo-errado", pr("opened", `I-${numero}`));

  expect((await receberWebhookDeGit(ctx, projeto.id, cabecalhos, corpo)).status).toBe(401);
  expect((await receberWebhookDeGit(ctx, outro.id, cabecalhos, corpo)).status).toBe(404);
  expect((await receberWebhookDeGit(ctx, "nao-e-uuid", cabecalhos, corpo)).status).toBe(404);
});

test("a mesma entrega repetida não aplica a mudança de novo", async () => {
  const { davi, projeto, itemId, numero, segredo, admin } = await montar();
  const mergeada = doGitHub(segredo, pr("closed", `I-${numero}`, { merged: true }), "entrega-1");
  await receberWebhookDeGit(ctx, projeto.id, mergeada.cabecalhos, mergeada.corpo);
  // o Time devolve o Item para ajustes; o reenvio antigo não pode concluí-lo de novo
  await mudarStatusDoItem(ctx, davi, itemId, "em_andamento");

  expect(await receberWebhookDeGit(ctx, projeto.id, mergeada.cabecalhos, mergeada.corpo)).toEqual({
    status: 200,
    mensagem: "Entrega já processada.",
  });
  expect((await obterItem(ctx, admin, itemId)).status).toBe("em_andamento");
});

test("entregas com mais de 30 dias são esquecidas na próxima chamada", async () => {
  const { projeto, numero, segredo } = await montar();
  const primeira = doGitHub(segredo, pr("closed", `I-${numero}`, { merged: true }), "antiga");
  await receberWebhookDeGit(ctx, projeto.id, primeira.cabecalhos, primeira.corpo);
  avancarDias(31);
  const outra = doGitHub(segredo, pr("closed", `I-${numero}`, { merged: true }), "nova");
  await receberWebhookDeGit(ctx, projeto.id, outra.cabecalhos, outra.corpo);

  const entregas = await ctx.db.select({ entrega: entregasDeWebhook.entrega }).from(entregasDeWebhook);
  expect(entregas).toEqual([{ entrega: "nova" }]);
});

test("Item fora da Sprint ativa ou cancelado é ignorado", async () => {
  const { projeto, itemId, numero, segredo, admin } = await montar();
  const noBacklog = await item(projeto.id, "Ainda no Backlog");
  const numeroDoBacklog = (await obterItem(ctx, admin, noBacklog)).numero;
  const cancelado = await item(projeto.id, "Desistimos");
  const numeroDoCancelado = (await obterItem(ctx, admin, cancelado)).numero;
  await cancelarItem(ctx, admin, cancelado);

  const { cabecalhos, corpo } = doGitHub(
    segredo,
    pr("closed", `I-${numero} I-${numeroDoBacklog} I-${numeroDoCancelado}`, { merged: true, user: { login: "fulano" } }),
  );
  expect((await receberWebhookDeGit(ctx, projeto.id, cabecalhos, corpo)).mensagem).toBe(`Itens movidos: I-${numero}.`);
  expect((await obterItem(ctx, admin, noBacklog)).status).toBe("a_fazer");
  expect((await obterItem(ctx, admin, itemId)).status).toBe("concluido");
});

test("PR de fork não move Item", async () => {
  const { projeto, itemId, numero, segredo, admin } = await montar();
  const { cabecalhos, corpo } = doGitHub(
    segredo,
    pr("opened", `I-${numero}`, { head: { repo: { full_name: "estranho/portal" } }, base: { repo: { full_name: "orgao/portal" } } }),
  );
  expect(await receberWebhookDeGit(ctx, projeto.id, cabecalhos, corpo)).toEqual({
    status: 200,
    mensagem: "Ignorado: pull request de fork.",
  });
  expect((await obterItem(ctx, admin, itemId)).status).toBe("a_fazer");
});

test("o GitLab autentica pelo token e mergeia pelo evento de merge request", async () => {
  const { projeto, itemId, numero, segredo, admin } = await montar();
  const corpo = JSON.stringify({
    object_kind: "merge_request",
    user: { username: "outra-pessoa", email: "davi@exemplo.com" },
    object_attributes: { action: "merge", title: "Ajustes", description: `Resolve I-${numero}`, draft: false },
  });
  const cabecalhos = (token: string) =>
    new Headers({ "x-gitlab-event": "Merge Request Hook", "x-gitlab-token": token, "x-gitlab-event-uuid": "uuid-1" });

  expect((await receberWebhookDeGit(ctx, projeto.id, cabecalhos("errado"), corpo)).status).toBe(401);
  expect((await receberWebhookDeGit(ctx, projeto.id, cabecalhos(segredo), corpo)).status).toBe(200);
  expect((await obterItem(ctx, admin, itemId)).status).toBe("concluido");
});

test("só o gestor liga a integração e vê o segredo", async () => {
  const { davi, projeto } = await montar();
  await expect(gerarSegredoDoWebhook(ctx, davi, projeto.id)).rejects.toThrow(AcessoNegado);
  await expect(obterSegredoDoWebhook(ctx, davi, projeto.id)).rejects.toThrow(AcessoNegado);
});
