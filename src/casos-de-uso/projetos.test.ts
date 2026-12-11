import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { AcessoNegado } from "./contexto";
import {
  arquivarProjeto,
  criarProjeto,
  desvincularUsuario,
  listarProjetos,
  obterProjeto,
  vincularUsuario,
} from "./projetos";
import { desativarUsuario } from "./usuarios";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);

const nomes = (projetos: { nome: string }[]) => projetos.map((p) => p.nome);

test("o Administrador cria um Projeto e o vê na lista", async () => {
  const admin = await administrador();

  await criarProjeto(ctx, admin, { nome: "Portal", descricao: "Portal do contribuinte" });

  expect(await listarProjetos(ctx, admin)).toEqual([
    expect.objectContaining({ nome: "Portal", descricao: "Portal do contribuinte" }),
  ]);
});

test("Projeto sem nome é recusado", async () => {
  await expect(
    criarProjeto(ctx, await administrador(), { nome: "  ", descricao: "" }),
  ).rejects.toThrow("Informe o nome do Projeto.");
});

test("o Administrador vê todos os Projetos; os demais, só aqueles a que estão vinculados", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  const folha = await criarProjeto(ctx, admin, { nome: "Folha", descricao: "" });
  await criarProjeto(ctx, admin, { nome: "Almoxarifado", descricao: "" });

  await vincularUsuario(ctx, admin, { usuarioId: davi.id, projetoId: portal.id });
  await vincularUsuario(ctx, admin, { usuarioId: davi.id, projetoId: folha.id });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: folha.id });

  expect(nomes(await listarProjetos(ctx, admin))).toEqual(["Almoxarifado", "Folha", "Portal"]);
  expect(nomes(await listarProjetos(ctx, davi))).toEqual(["Folha", "Portal"]);
  expect(nomes(await listarProjetos(ctx, nina))).toEqual(["Folha"]);
});

test("quem não está vinculado não abre o Projeto", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: davi.id, projetoId: portal.id });

  expect(await obterProjeto(ctx, davi, portal.id)).toMatchObject({ nome: "Portal" });
  expect(await obterProjeto(ctx, admin, portal.id)).toMatchObject({ nome: "Portal" });
  await expect(obterProjeto(ctx, nina, portal.id)).rejects.toThrow(AcessoNegado);
});

test("um Projeto inexistente responde como acesso negado, sem revelar que não existe", async () => {
  await expect(
    obterProjeto(ctx, await desenvolvedor(), "00000000-0000-4000-8000-000000000000"),
  ).rejects.toThrow(AcessoNegado);
});

test("o Projeto mostra seus vinculados", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });
  await vincularUsuario(ctx, admin, { usuarioId: davi.id, projetoId: portal.id });

  const projeto = await obterProjeto(ctx, nina, portal.id);

  expect(projeto.vinculados).toEqual([
    { id: davi.id, nome: "Davi", papel: "desenvolvedor" },
    { id: nina.id, nome: "Nina", papel: "negocio" },
  ]);
});

test("ao ser desvinculado, o usuário perde o acesso ao Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });

  await desvincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });

  expect(await listarProjetos(ctx, nina)).toEqual([]);
  await expect(obterProjeto(ctx, nina, portal.id)).rejects.toThrow(AcessoNegado);
});

test("vincular duas vezes o mesmo usuário não duplica o vínculo", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });

  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });

  expect((await obterProjeto(ctx, admin, portal.id)).vinculados).toHaveLength(1);
});

test("um Administrador não é vinculado a Projetos, porque já alcança todos", async () => {
  const admin = await administrador();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });

  await expect(
    vincularUsuario(ctx, admin, { usuarioId: admin.id, projetoId: portal.id }),
  ).rejects.toThrow("Administradores já têm acesso a todos os Projetos.");
});

test("usuário desativado some dos vinculados do Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });

  await desativarUsuario(ctx, admin, nina.id);

  expect((await obterProjeto(ctx, admin, portal.id)).vinculados).toEqual([]);
});

test("Projeto arquivado sai das listas, mas continua existindo para o Administrador", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });

  await arquivarProjeto(ctx, admin, portal.id);

  expect(await listarProjetos(ctx, admin)).toEqual([]);
  expect(await listarProjetos(ctx, nina)).toEqual([]);
  expect(await obterProjeto(ctx, admin, portal.id)).toMatchObject({
    nome: "Portal",
    arquivado: true,
  });
  await expect(obterProjeto(ctx, nina, portal.id)).rejects.toThrow(AcessoNegado);
});

test("só o Administrador cria, arquiva, vincula e desvincula", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor();
  const nina = await usuarioDeNegocio();
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: davi.id, projetoId: portal.id });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });
  const vinculo = { usuarioId: nina.id, projetoId: portal.id };

  for (const ator of [davi, nina]) {
    await expect(criarProjeto(ctx, ator, { nome: "X", descricao: "" })).rejects.toThrow(AcessoNegado);
    await expect(arquivarProjeto(ctx, ator, portal.id)).rejects.toThrow(AcessoNegado);
    await expect(vincularUsuario(ctx, ator, vinculo)).rejects.toThrow(AcessoNegado);
    await expect(desvincularUsuario(ctx, ator, vinculo)).rejects.toThrow(AcessoNegado);
  }
});
