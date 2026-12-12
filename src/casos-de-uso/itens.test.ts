import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import {
  cancelarItem,
  criarItem,
  editarItem,
  listarBacklog,
  listarResponsaveisPossiveis,
  moverItemNoBacklog,
  obterItem,
  origemDoNovoItem,
} from "./itens";
import { comentar } from "./comentarios";
import { arquivarProjeto, criarProjeto, vincularUsuario } from "./projetos";
import { aceitarChamado, recusarChamado } from "./triagem";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);

async function projetoCom(nome: string, ...pessoas: Usuario[]) {
  const admin = await administrador();
  const projeto = await criarProjeto(ctx, admin, { nome, descricao: "" });
  for (const pessoa of pessoas) {
    await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: projeto.id });
  }
  return projeto;
}

/** Um Chamado da solicitante, já aceito na Triagem (Em análise), salvo se pedido Aberto. */
async function chamadoDe(solicitante: Usuario, projetoId: string, titulo = "Erro ao emitir guia") {
  const { id } = await abrirChamado(ctx, solicitante, {
    projetoId,
    titulo,
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });
  await aceitarChamado(ctx, await administrador(), id);
  return id;
}

const item = { titulo: "Corrigir emissão", descricao: "", tipo: "defeito" } as const;
const titulos = (itens: { titulo: string }[]) => itens.map((i) => i.titulo);

test("o Time cria um Item sem Chamado, que nasce A fazer e no Backlog", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);

  const { id } = await criarItem(ctx, davi, {
    projetoId: projeto.id,
    titulo: "Atualizar o Java",
    descricao: "Sair do Java 11.",
    tipo: "tarefa_tecnica",
  });

  expect(await obterItem(ctx, davi, id)).toMatchObject({
    titulo: "Atualizar o Java",
    descricao: "Sair do Java 11.",
    tipo: "tarefa_tecnica",
    status: "a_fazer",
    chamado: null,
    responsavel: null,
    pontos: null,
    cancelado: false,
  });
  expect(titulos(await listarBacklog(ctx, davi, projeto.id))).toEqual(["Atualizar o Java"]);
  expect(titulos(await listarBacklog(ctx, await administrador(), projeto.id))).toEqual([
    "Atualizar o Java",
  ]);
});

test("um Chamado Em análise recebe vários Itens, e o negócio os vê no Chamado com título e status", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);

  await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId, ...item, titulo: "Corrigir tela" });
  await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId, ...item, titulo: "Cobrir com teste" });

  expect((await obterChamado(ctx, nina, chamadoId)).itens).toEqual([
    { id: expect.any(String), titulo: "Corrigir tela", status: "a_fazer", sprint: null, cancelado: false },
    { id: expect.any(String), titulo: "Cobrir com teste", status: "a_fazer", sprint: null, cancelado: false },
  ]);
});

test("o Item mostra o Chamado de origem com sua Urgência, no detalhe e no Backlog", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id, "Guia não emite");
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId, ...item });
  const origem = { id: chamadoId, numero: 1, titulo: "Guia não emite", urgencia: "alta" };

  expect((await obterItem(ctx, davi, id)).chamado).toEqual(origem);
  expect((await listarBacklog(ctx, davi, projeto.id))[0].chamado).toEqual(origem);
});

test("não se vincula Item a Chamado Aberto, Recusado ou de outro Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  const folha = await projetoCom("Folha", nina);
  const abrir = (projetoId: string) =>
    abrirChamado(ctx, nina, {
      projetoId,
      titulo: "x",
      descricao: "x",
      tipo: "problema",
      urgencia: "baixa",
    });
  const aberto = await abrir(portal.id);
  const recusado = await abrir(portal.id);
  await recusarChamado(ctx, admin, recusado.id, { motivo: "Não." });
  const deOutroProjeto = await chamadoDe(nina, folha.id);
  const criar = (chamadoId: string) =>
    criarItem(ctx, admin, { projetoId: portal.id, chamadoId, ...item });

  await expect(criar(aberto.id)).rejects.toThrow(
    "Só um Chamado Em análise pode receber Itens.",
  );
  await expect(criar(recusado.id)).rejects.toThrow(
    "Só um Chamado Em análise pode receber Itens.",
  );
  await expect(criar(deOutroProjeto)).rejects.toThrow("Chamado não encontrado.");
  await expect(criar("x")).rejects.toThrow("Chamado não encontrado.");
  expect(await listarBacklog(ctx, admin, portal.id)).toEqual([]);
});

test.each([
  [{ titulo: "  " }, "Informe o título."],
  [{ titulo: "x".repeat(201) }, "O título pode ter no máximo 200 caracteres."],
  [{ tipo: "epico" }, "Escolha o tipo do Item."],
  [{ pontos: -1 }, "Os pontos devem ser um número inteiro de 0 a 999."],
  [{ pontos: 2.5 }, "Os pontos devem ser um número inteiro de 0 a 999."],
  [{ pontos: 1000 }, "Os pontos devem ser um número inteiro de 0 a 999."],
])("Item com campo inválido %o é recusado", async (troca, mensagem) => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");

  await expect(
    // @ts-expect-error valores inválidos de propósito, como chegariam de um formulário adulterado
    criarItem(ctx, admin, { projetoId: projeto.id, ...item, ...troca }),
  ).rejects.toThrow(mensagem);
});

test("o responsável é um membro do Time que alcança o Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", nina, davi);
  const criar = (responsavelId: string) =>
    criarItem(ctx, admin, { projetoId: projeto.id, ...item, responsavelId, pontos: 3 });

  expect(await listarResponsaveisPossiveis(ctx, davi, projeto.id)).toEqual([
    { id: admin.id, nome: "Ana Admin" },
    { id: davi.id, nome: "Davi" },
  ]);
  const { id } = await criar(davi.id);
  expect(await obterItem(ctx, admin, id)).toMatchObject({
    responsavel: { id: davi.id, nome: "Davi" },
    pontos: 3,
  });
  await criar(admin.id);

  for (const invalido of [nina.id, eva.id, "x"]) {
    await expect(criar(invalido)).rejects.toThrow(
      "O responsável precisa ser do Time deste Projeto.",
    );
  }
});

test("o Time edita o Item", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, ...item });

  await editarItem(ctx, davi, id, {
    titulo: "Corrigir emissão da guia",
    descricao: "Erro no gerador de PDF.",
    tipo: "historia",
    responsavelId: davi.id,
    pontos: 5,
  });

  expect(await obterItem(ctx, davi, id)).toMatchObject({
    titulo: "Corrigir emissão da guia",
    descricao: "Erro no gerador de PDF.",
    tipo: "historia",
    responsavel: { id: davi.id, nome: "Davi" },
    pontos: 5,
  });
  await expect(editarItem(ctx, davi, id, { ...item, titulo: "" })).rejects.toThrow(
    "Informe o título.",
  );
});

test("o Backlog segue a ordem de criação até o Administrador reordenar", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const criar = (titulo: string) => criarItem(ctx, davi, { projetoId: projeto.id, ...item, titulo });
  const a = await criar("A");
  const b = await criar("B");
  const c = await criar("C");
  const ordem = async () => titulos(await listarBacklog(ctx, davi, projeto.id));
  expect(await ordem()).toEqual(["A", "B", "C"]);

  await moverItemNoBacklog(ctx, admin, c.id, "cima");
  expect(await ordem()).toEqual(["A", "C", "B"]);

  await moverItemNoBacklog(ctx, admin, a.id, "baixo");
  expect(await ordem()).toEqual(["C", "A", "B"]);

  await moverItemNoBacklog(ctx, admin, b.id, "topo");
  expect(await ordem()).toEqual(["B", "C", "A"]);

  // nas pontas, mover para fora não faz nada
  await moverItemNoBacklog(ctx, admin, b.id, "cima");
  await moverItemNoBacklog(ctx, admin, a.id, "baixo");
  expect(await ordem()).toEqual(["B", "C", "A"]);
});

test("o Backlog de um Projeto não se mistura com o de outro", async () => {
  const admin = await administrador();
  const portal = await projetoCom("Portal");
  const folha = await projetoCom("Folha");
  await criarItem(ctx, admin, { projetoId: portal.id, ...item, titulo: "Do Portal" });
  const daFolha = await criarItem(ctx, admin, { projetoId: folha.id, ...item, titulo: "Da Folha" });

  await moverItemNoBacklog(ctx, admin, daFolha.id, "topo");

  expect(titulos(await listarBacklog(ctx, admin, portal.id))).toEqual(["Do Portal"]);
  expect(titulos(await listarBacklog(ctx, admin, folha.id))).toEqual(["Da Folha"]);
});

test("só o Administrador reordena o Backlog", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, ...item });

  await expect(moverItemNoBacklog(ctx, davi, id, "topo")).rejects.toThrow(AcessoNegado);
});

test("Item cancelado sai do Backlog, continua existindo e não muda mais", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId, ...item });

  await cancelarItem(ctx, davi, id);

  expect(await listarBacklog(ctx, davi, projeto.id)).toEqual([]);
  expect(await obterItem(ctx, davi, id)).toMatchObject({ titulo: "Corrigir emissão", cancelado: true });
  expect((await obterChamado(ctx, nina, chamadoId)).itens).toEqual([
    expect.objectContaining({ titulo: "Corrigir emissão", cancelado: true }),
  ]);
  await expect(editarItem(ctx, davi, id, item)).rejects.toThrow("Este Item foi cancelado.");
  await expect(cancelarItem(ctx, davi, id)).rejects.toThrow("Este Item foi cancelado.");
  await expect(moverItemNoBacklog(ctx, await administrador(), id, "topo")).rejects.toThrow(
    "Este Item foi cancelado.",
  );
});

test("o Usuário de negócio não acessa o Backlog nem os Itens", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const semChamado = await criarItem(ctx, davi, { projetoId: projeto.id, ...item });

  await expect(listarBacklog(ctx, nina, projeto.id)).rejects.toThrow(AcessoNegado);
  await expect(obterItem(ctx, nina, semChamado.id)).rejects.toThrow(AcessoNegado);
  await expect(criarItem(ctx, nina, { projetoId: projeto.id, ...item })).rejects.toThrow(AcessoNegado);
  await expect(editarItem(ctx, nina, semChamado.id, item)).rejects.toThrow(AcessoNegado);
  await expect(cancelarItem(ctx, nina, semChamado.id)).rejects.toThrow(AcessoNegado);
  await expect(listarResponsaveisPossiveis(ctx, nina, projeto.id)).rejects.toThrow(AcessoNegado);
});

test("um Desenvolvedor não vinculado ao Projeto não acessa seus Itens", async () => {
  const davi = await desenvolvedor("Davi");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", davi);
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, ...item });

  await expect(listarBacklog(ctx, eva, projeto.id)).rejects.toThrow(AcessoNegado);
  await expect(obterItem(ctx, eva, id)).rejects.toThrow(AcessoNegado);
  await expect(criarItem(ctx, eva, { projetoId: projeto.id, ...item })).rejects.toThrow(AcessoNegado);
  await expect(editarItem(ctx, eva, id, item)).rejects.toThrow(AcessoNegado);
  await expect(cancelarItem(ctx, eva, id)).rejects.toThrow(AcessoNegado);
  await expect(obterItem(ctx, davi, "x")).rejects.toThrow(AcessoNegado);
});

test("vincular e desvincular um Item entram na Linha do tempo dos Chamados envolvidos", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const primeiro = await chamadoDe(nina, projeto.id, "Primeiro");
  const segundo = await chamadoDe(nina, projeto.id, "Segundo");
  const vinculos = async (chamadoId: string) =>
    (await obterChamado(ctx, nina, chamadoId)).linhaDoTempo
      .filter((evento) => evento.tipo !== "status")
      .map(({ tipo, autor, item }) => ({ tipo, autor, item }));

  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId: primeiro, ...item });
  expect(await vinculos(primeiro)).toEqual([
    { tipo: "item_vinculado", autor: "Davi", item: "Corrigir emissão" },
  ]);

  await editarItem(ctx, davi, id, { ...item, chamadoId: segundo });
  expect(await vinculos(primeiro)).toEqual([
    { tipo: "item_vinculado", autor: "Davi", item: "Corrigir emissão" },
    { tipo: "item_desvinculado", autor: "Davi", item: "Corrigir emissão" },
  ]);
  expect(await vinculos(segundo)).toEqual([
    { tipo: "item_vinculado", autor: "Davi", item: "Corrigir emissão" },
  ]);

  await editarItem(ctx, davi, id, { ...item, chamadoId: null });
  expect(await vinculos(segundo)).toHaveLength(2);
  expect((await obterItem(ctx, davi, id)).chamado).toBeNull();
  expect((await obterChamado(ctx, nina, segundo)).itens).toEqual([]);
});

test("editar um Item sem trocar de Chamado não acrescenta nada à Linha do tempo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId, ...item });
  const antes = (await obterChamado(ctx, nina, chamadoId)).linhaDoTempo;

  await editarItem(ctx, davi, id, { ...item, titulo: "Outro título", chamadoId });

  expect((await obterChamado(ctx, nina, chamadoId)).linhaDoTempo).toHaveLength(antes.length);
});

test("depois de desvinculado, o que o Item virar não chega ao negócio pela Linha do tempo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);
  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, chamadoId, ...item });

  await editarItem(ctx, davi, id, { ...item, chamadoId: null });
  await editarItem(ctx, davi, id, { ...item, titulo: "Segredo do Time", chamadoId: null });

  const visto = JSON.stringify(await obterChamado(ctx, nina, chamadoId));
  expect(visto).not.toContain("Segredo do Time");
  expect(visto).toContain("Corrigir emissão");
});

test("Itens de Projeto arquivado não são criados, editados, cancelados nem movidos", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const { id } = await criarItem(ctx, admin, { projetoId: projeto.id, ...item });
  await arquivarProjeto(ctx, admin, projeto.id);
  const arquivado = "Este Projeto está arquivado.";

  await expect(criarItem(ctx, admin, { projetoId: projeto.id, ...item })).rejects.toThrow(arquivado);
  await expect(editarItem(ctx, admin, id, { ...item, titulo: "Outro" })).rejects.toThrow(arquivado);
  await expect(cancelarItem(ctx, admin, id)).rejects.toThrow(arquivado);
  await expect(moverItemNoBacklog(ctx, admin, id, "topo")).rejects.toThrow(arquivado);
  expect(await obterItem(ctx, admin, id)).toMatchObject({ titulo: "Corrigir emissão", cancelado: false });
});

test("Itens criados ao mesmo tempo ficam em posições distintas do Backlog", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");

  const criados = await Promise.all(
    ["A", "B", "C", "D"].map((titulo) => criarItem(ctx, admin, { projetoId: projeto.id, ...item, titulo })),
  );
  // se dois tivessem a mesma Ordem, mover um deles para cima não trocaria de lugar com o outro
  const ultimo = (await listarBacklog(ctx, admin, projeto.id)).at(-1)!;
  await moverItemNoBacklog(ctx, admin, ultimo.id, "cima");
  await moverItemNoBacklog(ctx, admin, ultimo.id, "cima");
  await moverItemNoBacklog(ctx, admin, ultimo.id, "cima");

  expect(criados).toHaveLength(4);
  expect((await listarBacklog(ctx, admin, projeto.id))[0].id).toBe(ultimo.id);
});

test("movimento inválido é recusado", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const { id } = await criarItem(ctx, admin, { projetoId: projeto.id, ...item });

  // @ts-expect-error valor inválido de propósito, como chegaria de um formulário adulterado
  await expect(moverItemNoBacklog(ctx, admin, id, "lado")).rejects.toThrow("Movimento inválido.");
});

test("o Item copia texto e tipo do Chamado e leva só os anexos escolhidos, que precisam ser do Chamado de origem", async () => {
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", davi, nina);
  const png = (nome: string) => ({ nome, tipo: "image/png", dados: new Uint8Array(10) });
  const { id: chamadoId } = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Erro ao emitir guia",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
    anexos: [png("tela.png")],
  });
  await aceitarChamado(ctx, await administrador(), chamadoId);
  await comentar(ctx, nina, chamadoId, { texto: "Outra tela.", anexos: [png("outra.png")] });
  const outroChamado = await chamadoDe(nina, projeto.id, "Outro");

  const origem = await origemDoNovoItem(ctx, davi, projeto.id, chamadoId);
  expect(origem).toMatchObject({ titulo: "Erro ao emitir guia", descricao: "Tela em branco.", tipo: "defeito" });
  expect(origem.anexos.map((a) => a.nome)).toEqual(["tela.png", "outra.png"]);
  await expect(origemDoNovoItem(ctx, nina, projeto.id, chamadoId)).rejects.toThrow(AcessoNegado);

  const segunda = origem.anexos[1].id;
  await expect(
    criarItem(ctx, davi, { projetoId: projeto.id, ...item, chamadoId: outroChamado, anexoIds: [segunda] }),
  ).rejects.toThrow("Os anexos escolhidos não são do Chamado de origem.");
  await expect(criarItem(ctx, davi, { projetoId: projeto.id, ...item, anexoIds: [segunda] })).rejects.toThrow(
    "Para levar anexos, escolha o Chamado de origem.",
  );

  const { id } = await criarItem(ctx, davi, { projetoId: projeto.id, ...item, chamadoId, anexoIds: [segunda] });
  expect((await obterItem(ctx, davi, id)).anexos.map((a) => a.nome)).toEqual(["outra.png"]);
  // o arquivo não foi copiado: o Chamado segue com os seus
  expect((await obterChamado(ctx, nina, chamadoId)).anexos).toHaveLength(1);
});
