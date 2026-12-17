import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { atores, SENHA } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { entrar, usuarioDaSessao } from "./acesso";
import { trocarMinhaSenha } from "./conta";
import type { Contexto } from "./contexto";
import { entrarNaDemo, pessoasDaDemo } from "./demo";
import { prepararAtivacao } from "./duas-etapas";
import { gerarSegredoDoWebhook, receberWebhookDeGit } from "./integracao-git";
import { criarTokenDeApi } from "./tokens-de-api";
import { convidarUsuario, desativarUsuario, editarUsuario, pedirRedefinicaoDeSenha, reativarUsuario } from "./usuarios";
import { criarWebhookDeSaida } from "./webhooks-de-saida";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const demo: Contexto = { ...ctx, modoDemo: true };

test("fora da demonstração não há botões nem entrada sem senha", async () => {
  await gerente("Gil");
  expect(await pessoasDaDemo(ctx)).toEqual([]);
  await expect(entrarNaDemo(ctx, "gerente")).rejects.toThrow("Demonstração não encontrada.");
});

test("cada papel entra sem senha como a primeira pessoa ativa pelo nome", async () => {
  const admin = await administrador();
  await gerente("Gil");
  await desenvolvedor("Davi");
  const bia = await desenvolvedor("Bia");
  await usuarioDeNegocio("Nina");
  const caio = await desenvolvedor("Caio");
  await desativarUsuario(ctx, admin, bia.id);

  expect(await pessoasDaDemo(demo)).toEqual([
    { id: admin.id, nome: "Ana Admin", papel: "administrador" },
    { id: expect.any(String), nome: "Gil", papel: "gerente" },
    { id: caio.id, nome: "Caio", papel: "desenvolvedor" },
    { id: expect.any(String), nome: "Nina", papel: "negocio" },
  ]);

  const { token } = await entrarNaDemo(demo, "desenvolvedor");
  expect((await usuarioDaSessao(demo, token))?.id).toBe(caio.id);
  await expect(entrarNaDemo(demo, "externo")).rejects.toThrow("Papel não encontrado.");
  await expect(entrarNaDemo(demo, "qualquer")).rejects.toThrow("Papel não encontrado.");
});

test("na demonstração, contas, credenciais, Webhooks e Git ficam desligados", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projetoId = randomUUID();
  const desligado = "Na demonstração isso fica desligado.";

  await expect(convidarUsuario(demo, admin, { email: "x@exemplo.com", nome: "X", papel: "gerente" })).rejects.toThrow(desligado);
  await expect(editarUsuario(demo, admin, nina.id, { email: nina.email, nome: "Outra", papel: "gerente" })).rejects.toThrow(desligado);
  await expect(desativarUsuario(demo, admin, nina.id)).rejects.toThrow(desligado);
  await expect(reativarUsuario(demo, admin, nina.id)).rejects.toThrow(desligado);
  await expect(criarTokenDeApi(demo, nina, { nome: "ERP", escrita: true })).rejects.toThrow(desligado);
  await expect(prepararAtivacao(demo, admin)).rejects.toThrow(desligado);
  await expect(criarWebhookDeSaida(demo, admin, { projetoId, url: "https://exemplo.com", eventos: [] })).rejects.toThrow(desligado);
  await expect(gerarSegredoDoWebhook(demo, admin, projetoId)).rejects.toThrow(desligado);
  expect(await receberWebhookDeGit(demo, projetoId, new Headers(), "{}")).toEqual({ status: 404, mensagem: "Não encontrado." });

  const semSenha = "Na demonstração não há senha";
  await expect(entrar(demo, { email: nina.email, senha: SENHA })).rejects.toThrow(semSenha);
  await expect(pedirRedefinicaoDeSenha(demo, { email: nina.email })).rejects.toThrow(semSenha);
  await expect(
    trocarMinhaSenha(demo, nina, { senhaAtual: SENHA, novaSenha: "outra-senha-comprida", tokenDaSessao: "" }),
  ).rejects.toThrow(semSenha);
});
