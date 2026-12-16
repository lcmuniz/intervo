import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { aceitarHomologacao } from "./homologacao";
import { cancelarItem, editarItem } from "./itens";
import { arquivarProjeto } from "./projetos";
import { mudarStatusDoItem, obterQuadro } from "./quadro";
import { reabrirChamado } from "./reabertura";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, gerente, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const datas = { inicio: "2026-02-02", fim: "2026-02-13" };

/** Uma Sprint ativa no Projeto, com os Itens dados dentro dela. */
async function sprintAtivaCom(projetoId: string, ...itemIds: string[]) {
  const admin = await administrador();
  const sprint = await criarSprint(ctx, admin, { projetoId, ...datas });
  for (const itemId of itemIds) await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  return sprint;
}

/** O Quadro reduzido aos títulos de cada coluna. */
async function colunas(ator: Usuario, projetoId: string, filtro?: { responsavelId?: string }) {
  const quadro = await obterQuadro(ctx, ator, projetoId, filtro);
  return Object.fromEntries(
    Object.entries(quadro.colunas).map(([status, itens]) => [status, itens.map((i) => i.titulo)]),
  );
}

const mudancas = async (ator: Usuario, chamadoId: string) =>
  (await obterChamado(ctx, ator, chamadoId)).linhaDoTempo
    .filter((evento) => evento.tipo === "status" && evento.statusAnterior)
    .map((evento) => `${evento.statusAnterior}>${evento.statusNovo}`);

test("o Quadro mostra só os Itens da Sprint ativa, nas quatro colunas", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const a = await item(projeto.id, "A");
  const b = await item(projeto.id, "B");
  await item(projeto.id, "No Backlog");
  const planejado = await item(projeto.id, "Em Sprint só planejada");
  const cancelado = await item(projeto.id, "Cancelado");
  const sprint = await sprintAtivaCom(projeto.id, a, b, cancelado);
  await cancelarItem(ctx, admin, cancelado);
  const outra = await criarSprint(ctx, admin, {
    projetoId: projeto.id,
    inicio: "2026-02-16",
    fim: "2026-02-27",
  });
  await moverItemParaSprint(ctx, admin, planejado, outra.id);

  const quadro = await obterQuadro(ctx, davi, projeto.id);

  expect(quadro.sprint).toEqual({ id: sprint.id, nome: "Sprint #1", ...datas });
  expect(await colunas(davi, projeto.id)).toEqual({
    a_fazer: ["A", "B"],
    em_andamento: [],
    em_revisao: [],
    concluido: [],
  });
});

test("Projeto sem Sprint ativa tem Quadro vazio", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const a = await item(projeto.id, "A");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...datas });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  const quadro = await obterQuadro(ctx, admin, projeto.id);

  expect(quadro.sprint).toBeNull();
  expect(quadro.colunas).toEqual({ a_fazer: [], em_andamento: [], em_revisao: [], concluido: [] });
});

test("o Time move um Item para qualquer coluna, e o Status do item acompanha", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const a = await item(projeto.id, "A");
  const b = await item(projeto.id, "B");
  await sprintAtivaCom(projeto.id, a, b);

  await mudarStatusDoItem(ctx, davi, a, "em_revisao");
  await mudarStatusDoItem(ctx, davi, b, "concluido");

  expect(await colunas(davi, projeto.id)).toEqual({
    a_fazer: [],
    em_andamento: [],
    em_revisao: ["A"],
    concluido: ["B"],
  });

  await mudarStatusDoItem(ctx, davi, b, "a_fazer");

  expect((await colunas(davi, projeto.id)).a_fazer).toEqual(["B"]);
});

test("o Quadro filtra por responsável e lista quem pode ser escolhido", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const a = await item(projeto.id, "Do Davi");
  const b = await item(projeto.id, "Da Ana");
  const c = await item(projeto.id, "De ninguém");
  const dados = { descricao: "", tipo: "historia" } as const;
  await editarItem(ctx, admin, a, { ...dados, titulo: "Do Davi", responsavelId: davi.id });
  await editarItem(ctx, admin, b, { ...dados, titulo: "Da Ana", responsavelId: admin.id });
  await sprintAtivaCom(projeto.id, a, b, c);

  expect((await colunas(davi, projeto.id, { responsavelId: davi.id })).a_fazer).toEqual(["Do Davi"]);
  expect((await colunas(davi, projeto.id)).a_fazer).toEqual(["Do Davi", "Da Ana", "De ninguém"]);
  // filtro que não corresponde a ninguém do Time é ignorado
  expect((await colunas(davi, projeto.id, { responsavelId: "x" })).a_fazer).toHaveLength(3);
  expect((await obterQuadro(ctx, davi, projeto.id)).responsaveis).toEqual([
    { id: admin.id, nome: "Ana Admin" },
    { id: davi.id, nome: "Davi" },
  ]);
  expect((await obterQuadro(ctx, davi, projeto.id)).colunas.a_fazer[0]).toMatchObject({
    titulo: "Do Davi",
    responsavel: "Davi",
  });
});

test("só Itens da Sprint ativa mudam de status", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const noBacklog = await item(projeto.id, "No Backlog");
  const naPlanejada = await item(projeto.id, "Na planejada");
  const cancelado = await item(projeto.id, "Cancelado");
  const naAtiva = await item(projeto.id, "Na ativa");
  await sprintAtivaCom(projeto.id, naAtiva, cancelado);
  await cancelarItem(ctx, admin, cancelado);
  const outra = await criarSprint(ctx, admin, {
    projetoId: projeto.id,
    inicio: "2026-02-16",
    fim: "2026-02-27",
  });
  await moverItemParaSprint(ctx, admin, naPlanejada, outra.id);
  const foraDaAtiva = "Só Itens da Sprint ativa mudam de status.";

  await expect(mudarStatusDoItem(ctx, admin, noBacklog, "em_andamento")).rejects.toThrow(foraDaAtiva);
  await expect(mudarStatusDoItem(ctx, admin, naPlanejada, "em_andamento")).rejects.toThrow(foraDaAtiva);
  await expect(mudarStatusDoItem(ctx, admin, cancelado, "em_andamento")).rejects.toThrow(
    "Este Item foi cancelado.",
  );
  // @ts-expect-error valor inválido de propósito, como chegaria de um formulário adulterado
  await expect(mudarStatusDoItem(ctx, admin, naAtiva, "pronto")).rejects.toThrow("Status inválido.");
});

test("o Chamado acompanha os Itens até a homologação, sem ação de ninguém", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const b = await item(projeto.id, "B", chamadoId);
  await sprintAtivaCom(projeto.id, a, b);
  const status = async () => (await obterChamado(ctx, nina, chamadoId)).status;
  expect(await status()).toBe("planejado");

  await mudarStatusDoItem(ctx, davi, a, "em_andamento");
  expect(await status()).toBe("em_desenvolvimento");

  await mudarStatusDoItem(ctx, davi, a, "concluido");
  expect(await status()).toBe("em_desenvolvimento");

  await mudarStatusDoItem(ctx, davi, b, "concluido");
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "em_homologacao",
    previsao: null,
    podeReceberItens: false,
  });
  expect(await mudancas(nina, chamadoId)).toEqual([
    "aberto>em_analise",
    "em_analise>planejado",
    "planejado>em_desenvolvimento",
    "em_desenvolvimento>em_homologacao",
  ]);
  expect((await obterChamado(ctx, nina, chamadoId)).linhaDoTempo.at(-1)).toMatchObject({
    autor: "Davi",
    statusNovo: "em_homologacao",
  });
});

test("mover um Item de volta rebaixa o status do Chamado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const gil = await gerente("Gil");
  const projeto = await projetoCom("Portal", nina, davi, gil);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  await sprintAtivaCom(projeto.id, a);
  await mudarStatusDoItem(ctx, davi, a, "concluido");

  // o negócio está conferindo: o Desenvolvedor não puxa o Item de volta, o gestor sim
  await expect(mudarStatusDoItem(ctx, davi, a, "em_revisao")).rejects.toThrow(
    "O negócio está conferindo a entrega deste Item. Para retomá-lo, peça ao Gerente ou ao Administrador.",
  );
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");

  await mudarStatusDoItem(ctx, gil, a, "em_revisao");
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "em_desenvolvimento",
    previsao: "2026-02-13",
  });

  await mudarStatusDoItem(ctx, davi, a, "a_fazer");
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("planejado");
  expect((await mudancas(nina, chamadoId)).slice(-2)).toEqual([
    "em_homologacao>em_desenvolvimento",
    "em_desenvolvimento>planejado",
  ]);
});

test("mudar um Item de coluna sem mudar o status do Chamado não acrescenta nada à Linha do tempo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  await sprintAtivaCom(projeto.id, a);
  await mudarStatusDoItem(ctx, davi, a, "em_andamento");
  const antes = await mudancas(nina, chamadoId);

  await mudarStatusDoItem(ctx, davi, a, "em_revisao");
  await mudarStatusDoItem(ctx, davi, a, "em_revisao");

  expect(await mudancas(nina, chamadoId)).toEqual(antes);
});

test("depois do aceite, o Item só sai de Concluído pela Reabertura", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const admin = await administrador();
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  await sprintAtivaCom(projeto.id, a);
  await mudarStatusDoItem(ctx, davi, a, "concluido");
  const concluidos = async () => (await obterQuadro(ctx, davi, projeto.id)).colunas.concluido;
  expect(await concluidos()).toMatchObject([{ chamado: { status: "em_homologacao" } }]);

  await aceitarHomologacao(ctx, nina, chamadoId, { nota: 5 });

  expect(await concluidos()).toMatchObject([{ chamado: { status: "concluido" } }]);
  for (const ator of [davi, admin]) {
    await expect(mudarStatusDoItem(ctx, ator, a, "em_andamento")).rejects.toThrow(
      "O negócio já aceitou a entrega deste Item. Para retomá-lo, reabra o Chamado.",
    );
  }
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("concluido");

  await reabrirChamado(ctx, admin, chamadoId, { itemId: a });
  expect((await colunas(davi, projeto.id)).a_fazer).toEqual(["A"]);
});

test("um Chamado Concluído não recebe mais Itens", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  await sprintAtivaCom(projeto.id, a);
  await mudarStatusDoItem(ctx, await administrador(), a, "concluido");
  await aceitarHomologacao(ctx, nina, chamadoId);

  await expect(item(projeto.id, "Mais um", chamadoId)).rejects.toThrow(
    "Este Chamado está Concluído. Para receber Itens, ele precisa ser reaberto.",
  );
});

test("o Usuário de negócio e o Desenvolvedor de fora não acessam o Quadro", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", nina);
  const a = await item(projeto.id, "A");
  await sprintAtivaCom(projeto.id, a);

  for (const ator of [nina, eva]) {
    await expect(obterQuadro(ctx, ator, projeto.id)).rejects.toThrow(AcessoNegado);
    await expect(mudarStatusDoItem(ctx, ator, a, "concluido")).rejects.toThrow(AcessoNegado);
  }
});

test("em Projeto arquivado os Itens não mudam de status", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const a = await item(projeto.id, "A");
  await sprintAtivaCom(projeto.id, a);
  await arquivarProjeto(ctx, admin, projeto.id);

  await expect(mudarStatusDoItem(ctx, admin, a, "concluido")).rejects.toThrow(
    "Este Projeto está arquivado.",
  );
});

test("um Item Concluído não é cancelado, não troca de Chamado e não muda de Sprint", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const outro = await chamadoAceito(nina, projeto.id, "Outro");
  const a = await item(projeto.id, "A", chamadoId);
  await sprintAtivaCom(projeto.id, a);
  await mudarStatusDoItem(ctx, admin, a, "concluido");
  const dados = { titulo: "A", descricao: "", tipo: "historia" } as const;

  await expect(cancelarItem(ctx, admin, a)).rejects.toThrow(
    "Um Item Concluído não pode ser cancelado. Para retomá-lo, mova-o de coluna no Quadro ou reabra o Chamado.",
  );
  await expect(editarItem(ctx, admin, a, { ...dados, chamadoId: outro })).rejects.toThrow(
    "Um Item Concluído não pode trocar de Chamado.",
  );
  await expect(editarItem(ctx, admin, a, { ...dados, chamadoId: null })).rejects.toThrow(
    "Um Item Concluído não pode trocar de Chamado.",
  );
  await expect(moverItemParaSprint(ctx, admin, a, null)).rejects.toThrow(
    "Um Item Concluído não pode mudar de Sprint.",
  );
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");

  // editar sem trocar de Chamado continua permitido
  await editarItem(ctx, admin, a, { ...dados, titulo: "A, revisado", chamadoId });
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");
});
