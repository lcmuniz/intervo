import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { AcessoNegado } from "./contexto";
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
} from "./projetos";
import { desativarUsuario } from "./usuarios";
import { listarProjetosParaChamadoExterno } from "./chamado-externo";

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

test("as pessoas que podem ser vinculadas excluem Administradores, desativados e quem já está no Projeto", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: portal.id });
  await desativarUsuario(ctx, admin, bia.id);

  expect(await listarVinculaveis(ctx, admin, portal.id)).toEqual([
    { id: davi.id, nome: "Davi", papel: "desenvolvedor" },
  ]);
  await expect(listarVinculaveis(ctx, davi, portal.id)).rejects.toThrow(AcessoNegado);
});

test("não se vincula usuário desativado nem a Projeto arquivado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  const folha = await criarProjeto(ctx, admin, { nome: "Folha", descricao: "" });
  await desativarUsuario(ctx, admin, bia.id);
  await arquivarProjeto(ctx, admin, folha.id);

  await expect(
    vincularUsuario(ctx, admin, { usuarioId: bia.id, projetoId: portal.id }),
  ).rejects.toThrow("Este usuário está desativado.");
  await expect(
    vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: folha.id }),
  ).rejects.toThrow("Este Projeto está arquivado.");
});

test("ids malformados ou inexistentes são recusados sem quebrar", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const portal = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  const inexistente = "00000000-0000-4000-8000-000000000000";

  await expect(arquivarProjeto(ctx, admin, "x")).rejects.toThrow("Projeto não encontrado.");
  await expect(
    vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: inexistente }),
  ).rejects.toThrow("Projeto não encontrado.");
  await expect(
    vincularUsuario(ctx, admin, { usuarioId: "x", projetoId: portal.id }),
  ).rejects.toThrow("Usuário não encontrado.");
  await expect(
    vincularUsuario(ctx, admin, { usuarioId: inexistente, projetoId: portal.id }),
  ).rejects.toThrow("Usuário não encontrado.");
});

test("o Administrador corrige nome e descrição do Projeto", async () => {
  const admin = await administrador();
  const { id } = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });

  await editarProjeto(ctx, admin, id, { nome: " Portal do Contribuinte ", descricao: " Novo texto " });
  await expect(editarProjeto(ctx, admin, id, { nome: " ", descricao: "" })).rejects.toThrow(
    "Informe o nome do Projeto.",
  );

  expect(await obterProjeto(ctx, admin, id)).toMatchObject({
    nome: "Portal do Contribuinte",
    descricao: "Novo texto",
  });
});

test("só o Administrador edita e desarquiva; Projeto arquivado não é editado", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const { id } = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: davi.id, projetoId: id });

  await expect(editarProjeto(ctx, davi, id, { nome: "X", descricao: "" })).rejects.toThrow(AcessoNegado);
  await arquivarProjeto(ctx, admin, id);
  await expect(desarquivarProjeto(ctx, davi, id)).rejects.toThrow(AcessoNegado);
  await expect(editarProjeto(ctx, admin, id, { nome: "X", descricao: "" })).rejects.toThrow(
    "Projeto não encontrado.",
  );
});

test("desarquivar devolve o Projeto às listas, a quem continua vinculado e ao formulário público", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const { id } = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "", publico: true });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: id });
  await arquivarProjeto(ctx, admin, id);
  expect(nomes(await listarProjetosArquivados(ctx, admin))).toEqual(["Portal"]);
  await expect(obterProjeto(ctx, nina, id)).rejects.toThrow(AcessoNegado);

  await desarquivarProjeto(ctx, admin, id);

  expect(await listarProjetosArquivados(ctx, admin)).toEqual([]);
  expect(nomes(await listarProjetos(ctx, nina))).toEqual(["Portal"]);
  expect(nomes((await listarProjetosParaChamadoExterno(ctx))!)).toEqual(["Portal"]);
  expect(await obterProjeto(ctx, nina, id)).toMatchObject({ arquivado: false });
});

test("o Projeto nasce não público, e o Administrador muda isso depois", async () => {
  const admin = await administrador();
  const dados = { nome: "Portal", descricao: "" };
  const { id } = await criarProjeto(ctx, admin, dados);
  expect(await obterProjeto(ctx, admin, id)).toMatchObject({ publico: false });
  expect(await listarProjetosParaChamadoExterno(ctx)).toEqual([]);

  await editarProjeto(ctx, admin, id, { ...dados, publico: true });
  expect(nomes((await listarProjetosParaChamadoExterno(ctx))!)).toEqual(["Portal"]);

  // sem o campo, a edição mantém o que estava
  await editarProjeto(ctx, admin, id, dados);
  expect(await obterProjeto(ctx, admin, id)).toMatchObject({ publico: true });

  await editarProjeto(ctx, admin, id, { ...dados, publico: false });
  expect(await listarProjetosParaChamadoExterno(ctx)).toEqual([]);
});
