import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import {
  abrirChamado,
  editarChamado,
  listarChamados,
  obterChamado,
} from "./chamados";
import { AcessoNegado } from "./contexto";
import { ROTEIRO_DE_PROBLEMA } from "./roteiro-de-problema";
import {
  arquivarProjeto,
  criarProjeto,
  desvincularUsuario,
  vincularUsuario,
} from "./projetos";

const { ctx, enviados, avancarHoras } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);

/** Um Projeto com as pessoas dadas vinculadas a ele. */
async function projetoCom(...pessoas: Usuario[]) {
  const admin = await administrador();
  const projeto = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  for (const pessoa of pessoas) {
    await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: projeto.id });
  }
  return projeto;
}

const pedido = {
  titulo: "Erro ao emitir guia",
  descricao: "Ao clicar em Emitir, aparece uma tela em branco.",
  tipo: "problema",
  urgencia: "alta",
} as const;

const titulos = (chamados: { titulo: string }[]) => chamados.map((c) => c.titulo);

test("o Usuário de negócio abre um Chamado, que nasce Aberto em seu nome", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);

  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  expect(await obterChamado(ctx, nina, id)).toMatchObject({
    titulo: "Erro ao emitir guia",
    descricao: "Ao clicar em Emitir, aparece uma tela em branco.",
    tipo: "problema",
    urgencia: "alta",
    status: "aberto",
    solicitante: { id: nina.id, nome: "Nina" },
    abertoEm: new Date("2026-01-05T12:00:00Z"),
  });
});

test.each([
  [{ titulo: "   " }, "Informe o título."],
  [{ descricao: "" }, "Informe a descrição."],
  // o roteiro de problema sem nada preenchido, com as quebras de linha que o navegador envia
  [{ descricao: ROTEIRO_DE_PROBLEMA.replace(/\n/g, "\r\n") }, "Informe a descrição."],
  [{ tipo: "duvida" }, "Escolha o tipo do Chamado."],
  [{ urgencia: "urgentissima" }, "Escolha a Urgência."],
  [{ titulo: "x".repeat(201) }, "O título pode ter no máximo 200 caracteres."],
  [{ descricao: "x".repeat(20_001) }, "A descrição pode ter no máximo 20000 caracteres."],
])("Chamado com campo inválido %o é recusado", async (troca, mensagem) => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);

  await expect(
    // @ts-expect-error valores inválidos de propósito, como chegariam de um formulário adulterado
    abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, ...troca }),
  ).rejects.toThrow(mensagem);
});

test("só o Usuário de negócio abre Chamado", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(davi);
  const dados = { projetoId: projeto.id, ...pedido };

  await expect(abrirChamado(ctx, davi, dados)).rejects.toThrow(AcessoNegado);
  await expect(abrirChamado(ctx, await administrador(), dados)).rejects.toThrow(AcessoNegado);
});

test("quem não está vinculado ao Projeto não abre, não lista e não lê seus Chamados", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  await expect(abrirChamado(ctx, bia, { projetoId: projeto.id, ...pedido })).rejects.toThrow(
    AcessoNegado,
  );
  for (const estranho of [bia, davi]) {
    await expect(listarChamados(ctx, estranho, projeto.id)).rejects.toThrow(AcessoNegado);
    await expect(obterChamado(ctx, estranho, id)).rejects.toThrow(AcessoNegado);
  }
});

test("um Chamado inexistente ou com id malformado responde como acesso negado", async () => {
  const nina = await usuarioDeNegocio("Nina");

  await expect(
    obterChamado(ctx, nina, "00000000-0000-4000-8000-000000000000"),
  ).rejects.toThrow(AcessoNegado);
  await expect(obterChamado(ctx, nina, "x")).rejects.toThrow(AcessoNegado);
});

test("todos os vinculados veem todos os Chamados do Projeto, do mais novo ao mais antigo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina, bia, davi);
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, titulo: "Da Nina" });
  avancarHoras(1);
  await abrirChamado(ctx, bia, { projetoId: projeto.id, ...pedido, titulo: "Da Bia" });

  for (const pessoa of [nina, bia, davi, await administrador()]) {
    expect(titulos(await listarChamados(ctx, pessoa, projeto.id))).toEqual(["Da Bia", "Da Nina"]);
  }
});

test("a lista mostra só os Chamados do Projeto pedido", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom(nina);
  const folha = await criarProjeto(ctx, admin, { nome: "Folha", descricao: "" });
  await vincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId: folha.id });
  await abrirChamado(ctx, nina, { projetoId: portal.id, ...pedido, titulo: "Do Portal" });
  await abrirChamado(ctx, nina, { projetoId: folha.id, ...pedido, titulo: "Da Folha" });

  expect(titulos(await listarChamados(ctx, nina, folha.id))).toEqual(["Da Folha"]);
});

test("a lista filtra por tipo e por status", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, titulo: "Quebrou", tipo: "problema" });
  await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    ...pedido,
    titulo: "Quero relatório",
    tipo: "funcionalidade",
  });

  expect(titulos(await listarChamados(ctx, nina, projeto.id, { tipo: "funcionalidade" }))).toEqual([
    "Quero relatório",
  ]);
  expect(await listarChamados(ctx, nina, projeto.id, { status: "aberto" })).toHaveLength(2);
  expect(await listarChamados(ctx, nina, projeto.id, { status: "recusado" })).toEqual([]);
});

test("a busca encontra texto no título ou na descrição, sem diferenciar maiúsculas", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, titulo: "Erro na GUIA", descricao: "x" });
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, titulo: "Lentidão", descricao: "A guia demora" });
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, titulo: "Relatório", descricao: "100% errado" });

  expect(titulos(await listarChamados(ctx, nina, projeto.id, { busca: "guia" })).sort()).toEqual([
    "Erro na GUIA",
    "Lentidão",
  ]);
  // % e _ são texto comum na busca, não curingas
  expect(titulos(await listarChamados(ctx, nina, projeto.id, { busca: "100%" }))).toEqual(["Relatório"]);
  expect(await listarChamados(ctx, nina, projeto.id, { busca: "_" })).toEqual([]);
});

test("o Solicitante edita título, descrição e Urgência enquanto o Chamado está Aberto", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  await editarChamado(ctx, nina, id, {
    titulo: "Erro ao emitir guia de ITCD",
    descricao: "Tela em branco no Chrome.",
    urgencia: "media",
  });

  expect(await obterChamado(ctx, nina, id)).toMatchObject({
    titulo: "Erro ao emitir guia de ITCD",
    descricao: "Tela em branco no Chrome.",
    urgencia: "media",
    tipo: "problema",
  });
});

test("a edição passa pelas mesmas validações da abertura", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  await expect(
    editarChamado(ctx, nina, id, { titulo: "", descricao: "x", urgencia: "alta" }),
  ).rejects.toThrow("Informe o título.");
});

test("só o Solicitante edita o Chamado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina, bia, davi);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });
  const mudanca = { titulo: "Outro", descricao: "Outra", urgencia: "baixa" } as const;

  for (const outro of [bia, davi, await administrador()]) {
    await expect(editarChamado(ctx, outro, id, mudanca)).rejects.toThrow(AcessoNegado);
  }
  expect(await obterChamado(ctx, nina, id)).toMatchObject({ titulo: "Erro ao emitir guia" });
});

test("o Chamado informa a quem o vê se ele pode editá-lo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const projeto = await projetoCom(nina, bia);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  expect((await obterChamado(ctx, nina, id)).podeEditar).toBe(true);
  expect((await obterChamado(ctx, bia, id)).podeEditar).toBe(false);
});

test("valores de filtro que não existem são ignorados em vez de quebrar a lista", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  expect(
    await listarChamados(ctx, nina, projeto.id, { status: "toString", tipo: "constructor" }),
  ).toHaveLength(1);
});

test("o Solicitante desvinculado do Projeto perde o acesso ao próprio Chamado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  await desvincularUsuario(ctx, await administrador(), { usuarioId: nina.id, projetoId: projeto.id });

  await expect(obterChamado(ctx, nina, id)).rejects.toThrow(AcessoNegado);
  await expect(
    editarChamado(ctx, nina, id, { titulo: "x", descricao: "x", urgencia: "alta" }),
  ).rejects.toThrow(AcessoNegado);
});

test("em Projeto arquivado, só o Administrador ainda lê os Chamados", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido });

  await arquivarProjeto(ctx, admin, projeto.id);

  expect(await listarChamados(ctx, admin, projeto.id)).toHaveLength(1);
  await expect(listarChamados(ctx, nina, projeto.id)).rejects.toThrow(AcessoNegado);
  await expect(obterChamado(ctx, nina, id)).rejects.toThrow(AcessoNegado);
  await expect(abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido })).rejects.toThrow(
    AcessoNegado,
  );
});

test("os Chamados recebem numeração automática a partir de #1 por Projeto e podem ser buscados pelo número", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom(nina);
  const folha = await projetoCom(nina);

  const c1 = await abrirChamado(ctx, nina, { projetoId: portal.id, ...pedido, titulo: "Primeiro" });
  const c2 = await abrirChamado(ctx, nina, { projetoId: portal.id, ...pedido, titulo: "Segundo" });
  const f1 = await abrirChamado(ctx, nina, { projetoId: folha.id, ...pedido, titulo: "Da Folha" });

  expect([c1.numero, c2.numero, f1.numero]).toEqual([1, 2, 1]);
  expect((await obterChamado(ctx, nina, c2.id)).numero).toBe(2);
  expect(titulos(await listarChamados(ctx, nina, portal.id, { busca: "#2" }))).toEqual(["Segundo"]);
  expect(titulos(await listarChamados(ctx, nina, portal.id, { busca: "1" }))).toEqual(["Primeiro"]);
});

test("o filtro de status aceita múltiplos status e lista vazia", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, titulo: "Aberto" });

  expect(titulos(await listarChamados(ctx, nina, projeto.id, { status: ["aberto", "em_analise"] }))).toEqual([
    "Aberto",
  ]);
  expect(titulos(await listarChamados(ctx, nina, projeto.id, { status: "aberto,em_analise" }))).toEqual([
    "Aberto",
  ]);
  expect(await listarChamados(ctx, nina, projeto.id, { status: ["concluido", "recusado"] })).toEqual([]);
  expect(await listarChamados(ctx, nina, projeto.id, { status: [] })).toEqual([]);
});

test("o roteiro de problema preenchido é aceito como descrição", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  const descricao = ROTEIRO_DE_PROBLEMA.replace("1. ", "1. Clicar em Emitir");

  const { id } = await abrirChamado(ctx, nina, { projetoId: projeto.id, ...pedido, descricao });

  expect((await obterChamado(ctx, nina, id)).descricao).toBe(descricao.trim());
});
