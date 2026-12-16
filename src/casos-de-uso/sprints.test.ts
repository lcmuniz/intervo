import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { listarChamados, obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { cancelarItem, criarItem, editarItem, listarBacklog, moverItemNoBacklog, obterItem } from "./itens";
import { obterProgressoDasSprints } from "./progresso";
import { arquivarProjeto } from "./projetos";
import { mudarStatusDoItem } from "./quadro";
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
  sugerirProximaSprint,
} from "./sprints";

const { ctx, enviados, avancarDias } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const primeira = { inicio: "2026-02-02", fim: "2026-02-13" };
const segunda = { inicio: "2026-02-16", fim: "2026-02-27" };
const titulos = (itens: { titulo: string }[]) => itens.map((i) => i.titulo);

/** Só as mudanças de status da Linha do tempo, como "de>para". */
const mudancas = async (ator: Parameters<typeof obterChamado>[1], chamadoId: string) =>
  (await obterChamado(ctx, ator, chamadoId)).linhaDoTempo
    .filter((evento) => evento.tipo === "status" && evento.statusAnterior)
    .map((evento) => `${evento.statusAnterior}>${evento.statusNovo}`);

test("o Time cria uma Sprint planejada, numerada automaticamente a partir de #1", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);

  await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });

  expect(await listarSprints(ctx, davi, projeto.id)).toEqual([
    {
      id: expect.any(String),
      numero: 1,
      nome: "Sprint #1",
      inicio: "2026-02-02",
      fim: "2026-02-13",
      situacao: "planejada",
      itens: [],
    },
  ]);
});

test.each([
  [{ fim: "2026-02-01" }, "O fim da Sprint não pode ser antes do início."],
  [{ inicio: "02/02/2026" }, "Informe datas válidas de início e fim."],
  [{ fim: "2026-02-30" }, "Informe datas válidas de início e fim."],
  [{ fim: "" }, "Informe datas válidas de início e fim."],
  [{ inicio: "0000-01-01" }, "Informe datas válidas de início e fim."],
  [{ fim: "2026-13-01" }, "Informe datas válidas de início e fim."],
])("Sprint com %o é recusada", async (troca, mensagem) => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");

  await expect(
    criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira, ...troca }),
  ).rejects.toThrow(mensagem);
});

test("uma Sprint de um dia só é aceita", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");

  await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira, fim: primeira.inicio });

  expect(await listarSprints(ctx, admin, projeto.id)).toHaveLength(1);
});

test("o Time move Itens do Backlog para a Sprint e de volta", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const a = await item(projeto.id, "A");
  await item(projeto.id, "B");
  const sprint = await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });

  await moverItemParaSprint(ctx, davi, a, sprint.id);

  expect(titulos(await listarBacklog(ctx, davi, projeto.id))).toEqual(["B"]);
  expect(titulos((await listarSprints(ctx, davi, projeto.id))[0].itens)).toEqual(["A"]);
  expect((await obterItem(ctx, davi, a)).sprint).toEqual({ id: sprint.id, nome: "Sprint #1", situacao: "planejada" });

  await moverItemParaSprint(ctx, davi, a, null);

  expect(titulos(await listarBacklog(ctx, davi, projeto.id))).toEqual(["A", "B"]);
  expect((await listarSprints(ctx, davi, projeto.id))[0].itens).toEqual([]);
});

test("iniciar torna a Sprint ativa, e só há uma ativa por Projeto", async () => {
  const admin = await administrador();
  const portal = await projetoCom("Portal");
  const folha = await projetoCom("Folha");
  const s1 = await criarSprint(ctx, admin, { projetoId: portal.id, ...primeira });
  const s2 = await criarSprint(ctx, admin, { projetoId: portal.id, ...segunda });
  const deOutroProjeto = await criarSprint(ctx, admin, { projetoId: folha.id, ...primeira });

  await iniciarSprint(ctx, admin, s1.id);

  await expect(iniciarSprint(ctx, admin, s2.id)).rejects.toThrow(
    "Já existe uma Sprint ativa neste Projeto.",
  );
  await expect(iniciarSprint(ctx, admin, s1.id)).rejects.toThrow(
    "Só uma Sprint planejada pode ser iniciada.",
  );
  await iniciarSprint(ctx, admin, deOutroProjeto.id);
  // a ativa vem primeiro
  expect(
    (await listarSprints(ctx, admin, portal.id)).map((s) => [s.nome, s.situacao]),
  ).toEqual([
    ["Sprint #1", "ativa"],
    ["Sprint #2", "planejada"],
  ]);
});

test("de duas Sprints iniciadas ao mesmo tempo no mesmo Projeto, só uma fica ativa", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const s1 = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  const s2 = await criarSprint(ctx, admin, { projetoId: projeto.id, ...segunda });

  const resultados = await Promise.allSettled([
    iniciarSprint(ctx, admin, s1.id),
    iniciarSprint(ctx, admin, s2.id),
  ]);

  expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(
    (await listarSprints(ctx, admin, projeto.id)).filter((s) => s.situacao === "ativa"),
  ).toHaveLength(1);
});

test("um Item só vai para Sprint do próprio Projeto, e Item cancelado não vai", async () => {
  const admin = await administrador();
  const portal = await projetoCom("Portal");
  const folha = await projetoCom("Folha");
  const a = await item(portal.id, "A");
  const cancelado = await item(portal.id, "Cancelado");
  await cancelarItem(ctx, admin, cancelado);
  const daFolha = await criarSprint(ctx, admin, { projetoId: folha.id, ...primeira });
  const doPortal = await criarSprint(ctx, admin, { projetoId: portal.id, ...primeira });

  await expect(moverItemParaSprint(ctx, admin, a, daFolha.id)).rejects.toThrow(
    "Sprint não encontrada.",
  );
  await expect(moverItemParaSprint(ctx, admin, a, "x")).rejects.toThrow("Sprint não encontrada.");
  await expect(moverItemParaSprint(ctx, admin, cancelado, doPortal.id)).rejects.toThrow(
    "Este Item foi cancelado.",
  );
});

test("Item em Sprint não é reordenado no Backlog", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const a = await item(projeto.id, "A");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  await expect(moverItemNoBacklog(ctx, admin, a, "topo")).rejects.toThrow(
    "Este Item está em uma Sprint.",
  );
});

test("o Usuário de negócio e o Desenvolvedor de fora não mexem com Sprints", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", nina);
  const a = await item(projeto.id, "A");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });

  for (const ator of [nina, eva]) {
    await expect(criarSprint(ctx, ator, { projetoId: projeto.id, ...segunda })).rejects.toThrow(AcessoNegado);
    await expect(listarSprints(ctx, ator, projeto.id)).rejects.toThrow(AcessoNegado);
    await expect(iniciarSprint(ctx, ator, sprint.id)).rejects.toThrow(AcessoNegado);
    await expect(moverItemParaSprint(ctx, ator, a, sprint.id)).rejects.toThrow(AcessoNegado);
  }
  await expect(iniciarSprint(ctx, admin, "x")).rejects.toThrow(AcessoNegado);
});

test("em Projeto arquivado não se cria, inicia nem preenche Sprint", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const a = await item(projeto.id, "A");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await arquivarProjeto(ctx, admin, projeto.id);
  const arquivado = "Este Projeto está arquivado.";

  await expect(criarSprint(ctx, admin, { projetoId: projeto.id, ...segunda })).rejects.toThrow(arquivado);
  await expect(iniciarSprint(ctx, admin, sprint.id)).rejects.toThrow(arquivado);
  await expect(moverItemParaSprint(ctx, admin, a, sprint.id)).rejects.toThrow(arquivado);
});

test("com um Item em Sprint, o Chamado aparece Planejado e com Previsão para o negócio e para o Time", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "Corrigir tela", chamadoId);
  await item(projeto.id, "Cobrir com teste", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ status: "em_analise", previsao: null });

  await moverItemParaSprint(ctx, admin, a, sprint.id);

  for (const ator of [nina, admin]) {
    expect(await obterChamado(ctx, ator, chamadoId)).toMatchObject({
      status: "planejado",
      previsao: "2026-02-13",
    });
    expect(await listarChamados(ctx, ator, projeto.id)).toEqual([
      expect.objectContaining({ status: "planejado", previsao: "2026-02-13" }),
    ]);
  }
});

test("o Chamado mostra ao negócio a Sprint de cada Item vinculado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "Na Sprint", chamadoId);
  await item(projeto.id, "No Backlog", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  expect((await obterChamado(ctx, nina, chamadoId)).itens).toEqual([
    expect.objectContaining({ titulo: "Na Sprint", sprint: "Sprint #1" }),
    expect.objectContaining({ titulo: "No Backlog", sprint: null }),
  ]);
});

test("a Previsão é o fim da Sprint mais distante entre as dos Itens do Chamado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const b = await item(projeto.id, "B", chamadoId);
  const s1 = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  const s2 = await criarSprint(ctx, admin, { projetoId: projeto.id, ...segunda });

  await moverItemParaSprint(ctx, admin, a, s1.id);
  await moverItemParaSprint(ctx, admin, b, s2.id);

  expect((await obterChamado(ctx, nina, chamadoId)).previsao).toBe("2026-02-27");
});

test("retirar todos os Itens da Sprint devolve o Chamado a Em análise, sem Previsão", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  await moverItemParaSprint(ctx, admin, a, null);

  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ status: "em_analise", previsao: null });
});

test("cada mudança do status calculado entra na Linha do tempo, em nome de quem a causou", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const b = await item(projeto.id, "B", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });

  await moverItemParaSprint(ctx, davi, a, sprint.id);
  // o segundo Item na Sprint não muda o status: nada de novo na Linha do tempo
  await moverItemParaSprint(ctx, davi, b, sprint.id);
  await moverItemParaSprint(ctx, davi, a, null);
  await moverItemParaSprint(ctx, davi, b, null);

  expect(await mudancas(nina, chamadoId)).toEqual([
    "aberto>em_analise",
    "em_analise>planejado",
    "planejado>em_analise",
  ]);
  expect((await obterChamado(ctx, nina, chamadoId)).linhaDoTempo.at(-1)).toMatchObject({
    autor: "Davi",
    statusNovo: "em_analise",
  });
});

test("cancelar o único Item planejado devolve o Chamado a Em análise, com registro", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  await cancelarItem(ctx, admin, a);

  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ status: "em_analise", previsao: null });
  expect(await mudancas(nina, chamadoId)).toEqual([
    "aberto>em_analise",
    "em_analise>planejado",
    "planejado>em_analise",
  ]);
});

test("trocar o Chamado de um Item planejado muda o status dos dois Chamados", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const de = await chamadoAceito(nina, projeto.id, "De");
  const para = await chamadoAceito(nina, projeto.id, "Para");
  const a = await item(projeto.id, "A", de);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  await editarItem(ctx, admin, a, { titulo: "A", descricao: "", tipo: "historia", chamadoId: para });

  expect(await obterChamado(ctx, nina, de)).toMatchObject({ status: "em_analise" });
  expect(await obterChamado(ctx, nina, para)).toMatchObject({ status: "planejado", previsao: "2026-02-13" });
  expect((await mudancas(nina, de)).at(-1)).toBe("planejado>em_analise");
  expect((await mudancas(nina, para)).at(-1)).toBe("em_analise>planejado");
});

test("um Chamado Planejado ainda recebe Itens", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  await criarItem(ctx, admin, {
    projetoId: projeto.id,
    chamadoId,
    titulo: "B",
    descricao: "",
    tipo: "historia",
  });

  expect((await obterChamado(ctx, nina, chamadoId)).itens).toHaveLength(2);
});

test("o filtro por status encontra Chamados pelo status calculado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const planejado = await chamadoAceito(nina, projeto.id, "Planejado");
  await chamadoAceito(nina, projeto.id, "Só aceito");
  const a = await item(projeto.id, "A", planejado);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);

  const comStatus = async (status: string) =>
    titulos(await listarChamados(ctx, nina, projeto.id, { status }));
  expect(await comStatus("planejado")).toEqual(["Planejado"]);
  expect(await comStatus("em_analise")).toEqual(["Só aceito"]);
  expect(await comStatus("concluido")).toEqual([]);
});

test("cada Projeto numera suas Sprints a partir de #1 independentemente", async () => {
  const admin = await administrador();
  const portal = await projetoCom("Portal");
  const folha = await projetoCom("Folha");

  const p1 = await criarSprint(ctx, admin, { projetoId: portal.id, ...primeira });
  const p2 = await criarSprint(ctx, admin, { projetoId: portal.id, ...segunda });
  const f1 = await criarSprint(ctx, admin, { projetoId: folha.id, ...primeira });

  expect([p1.nome, p2.nome, f1.nome]).toEqual(["Sprint #1", "Sprint #2", "Sprint #1"]);
});

test("cadência configurável sugere início na próxima data da semana configurada e término pelas semanas", async () => {
  avancarDias(4); // de segunda 2026-01-05 para sexta 2026-01-09
  const admin = await administrador();
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("ITCD", gil, davi, nina);

  // padrão: 2 semanas, início na segunda-feira (1)
  expect(await obterConfiguracaoDeSprints(ctx, davi, projeto.id)).toEqual({
    duracaoEmSemanas: 2,
    diaDeInicio: 1,
  });
  expect(await sugerirProximaSprint(ctx, davi, projeto.id)).toMatchObject({
    numero: 1,
    nome: "Sprint #1",
    inicio: "2026-01-12", // próxima segunda
    fim: "2026-01-23", // sexta da 2ª semana
  });

  // só Administrador e Gerente alteram a cadência
  await expect(
    configurarSprints(ctx, davi, projeto.id, { duracaoEmSemanas: 3, diaDeInicio: 3 }),
  ).rejects.toThrow(AcessoNegado);
  await expect(
    configurarSprints(ctx, nina, projeto.id, { duracaoEmSemanas: 3, diaDeInicio: 3 }),
  ).rejects.toThrow(AcessoNegado);
  await configurarSprints(ctx, gil, projeto.id, { duracaoEmSemanas: 1, diaDeInicio: 1 });
  expect(await sugerirProximaSprint(ctx, admin, projeto.id)).toMatchObject({
    inicio: "2026-01-12",
    fim: "2026-01-16",
  });
});

test("ao alterar o fim da Sprint atual para quinta, a próxima pula a sexta e começa na segunda configurada", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("ITCD", davi, nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "Ajuste", chamadoId);

  // Sprint #1: segunda 2026-11-30 a sexta 2026-12-11 (padrão: 2 semanas, segundas)
  const s1 = await criarSprint(ctx, davi, {
    projetoId: projeto.id,
    inicio: "2026-11-30",
    fim: "2026-12-11",
  });
  await moverItemParaSprint(ctx, davi, a, s1.id);
  await iniciarSprint(ctx, davi, s1.id);

  // Usuário altera o fim da Sprint #1 para quinta-feira (2026-12-10)
  await editarDatasDaSprint(ctx, davi, s1.id, { inicio: "2026-11-30", fim: "2026-12-10" });

  // A Previsão do Chamado acompanha o novo fim
  expect((await obterChamado(ctx, nina, chamadoId)).previsao).toBe("2026-12-10");

  // Próxima Sprint (#2): pula a sexta (11/12) e começa na segunda (14/12), terminando em 25/12
  expect(await sugerirProximaSprint(ctx, davi, projeto.id)).toMatchObject({
    numero: 2,
    nome: "Sprint #2",
    inicio: "2026-12-14",
    fim: "2026-12-25",
  });

  // Se o usuário mudar a cadência para começar às quartas (3) com 3 semanas
  await configurarSprints(ctx, admin, projeto.id, { duracaoEmSemanas: 3, diaDeInicio: 3 });
  expect(await sugerirProximaSprint(ctx, davi, projeto.id)).toMatchObject({
    numero: 2,
    nome: "Sprint #2",
    inicio: "2026-12-16", // próxima quarta após quinta 10/12
    fim: "2027-01-05", // terça da 3ª semana
  });

  // Sprint encerrada não aceita alteração de datas
  await encerrarSprint(ctx, davi, s1.id);
  await expect(
    editarDatasDaSprint(ctx, davi, s1.id, { inicio: "2026-11-30", fim: "2026-12-12" }),
  ).rejects.toThrow("Uma Sprint encerrada ou cancelada não pode ter as datas alteradas.");
});

test("renomear muda o nome da Sprint e mantém o número", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const sprint = await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });

  await renomearSprint(ctx, davi, sprint.id, { nome: "  Lançamento   do portal " });

  expect(await listarSprints(ctx, davi, projeto.id)).toMatchObject([
    { numero: 1, nome: "Lançamento do portal" },
  ]);
  await expect(renomearSprint(ctx, davi, sprint.id, { nome: "   " })).rejects.toThrow(
    "Informe o nome da Sprint.",
  );
  await iniciarSprint(ctx, davi, sprint.id);
  await encerrarSprint(ctx, davi, sprint.id);
  await expect(renomearSprint(ctx, davi, sprint.id, { nome: "Outro" })).rejects.toThrow(
    "Uma Sprint encerrada ou cancelada não pode ser renomeada.",
  );
});

test("só o Time do Projeto renomeia ou cancela uma Sprint", async () => {
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", davi, nina);
  const sprint = await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });

  await expect(renomearSprint(ctx, nina, sprint.id, { nome: "X" })).rejects.toThrow(AcessoNegado);
  await expect(cancelarSprint(ctx, nina, sprint.id)).rejects.toThrow(AcessoNegado);
});

test("cancelar uma Sprint planejada devolve os Itens ao Backlog e o Chamado a Em análise", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const cancelado = await item(projeto.id, "Cancelado");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);
  await moverItemParaSprint(ctx, admin, cancelado, sprint.id);
  await cancelarItem(ctx, admin, cancelado);

  await cancelarSprint(ctx, admin, sprint.id);

  expect(titulos(await listarBacklog(ctx, admin, projeto.id))).toEqual(["A"]);
  expect(await listarSprints(ctx, admin, projeto.id)).toMatchObject([
    { situacao: "cancelada", itens: [] },
  ]);
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ status: "em_analise", previsao: null });
  expect(await mudancas(nina, chamadoId)).toEqual([
    "aberto>em_analise",
    "em_analise>planejado",
    "planejado>em_analise",
  ]);
  expect((await obterChamado(ctx, nina, chamadoId)).linhaDoTempo.at(-1)).toMatchObject({
    statusNovo: "em_analise",
    detalhe: `${sprint.nome} cancelada.`,
  });
});

test("uma Sprint cancelada não recebe Itens, não muda e não volta", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const a = await item(projeto.id, "A");
  const sprint = await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });
  await cancelarSprint(ctx, davi, sprint.id);

  await expect(moverItemParaSprint(ctx, davi, a, sprint.id)).rejects.toThrow(
    "Uma Sprint cancelada não recebe Itens.",
  );
  await expect(editarDatasDaSprint(ctx, davi, sprint.id, segunda)).rejects.toThrow(
    "Uma Sprint encerrada ou cancelada não pode ter as datas alteradas.",
  );
  await expect(cancelarSprint(ctx, davi, sprint.id)).rejects.toThrow(
    "Só uma Sprint planejada pode ser cancelada.",
  );
  await expect(iniciarSprint(ctx, davi, sprint.id)).rejects.toThrow();
});

test("só uma Sprint planejada pode ser cancelada", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const sprint = await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });
  await iniciarSprint(ctx, davi, sprint.id);

  await expect(cancelarSprint(ctx, davi, sprint.id)).rejects.toThrow(
    "Só uma Sprint planejada pode ser cancelada.",
  );
});

test("a Sprint cancelada conta no número, mas não nas datas sugeridas", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  await criarSprint(ctx, davi, { projetoId: projeto.id, ...primeira });
  const semASegunda = await sugerirProximaSprint(ctx, davi, projeto.id);
  const s2 = await criarSprint(ctx, davi, { projetoId: projeto.id, ...segunda });
  await cancelarSprint(ctx, davi, s2.id);

  const sugestao = await sugerirProximaSprint(ctx, davi, projeto.id);
  const s3 = await criarSprint(ctx, davi, { projetoId: projeto.id });

  const datas = { inicio: semASegunda.inicio, fim: semASegunda.fim };
  expect(sugestao).toMatchObject({ numero: 3, nome: "Sprint #3", ...datas });
  expect(s3).toMatchObject({ numero: 3, ...datas });
});

test("encerrar grava as Notas da Sprint e as envia por e-mail ao negócio do Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const pronto = await chamadoAceito(nina, projeto.id, "Guia sem carimbo");
  const pela_metade = await chamadoAceito(nina, projeto.id, "Relatório lento");
  const a = await item(projeto.id, "A", pronto);
  const b = await item(projeto.id, "B", pela_metade);
  const c = await item(projeto.id, "C", pela_metade);
  const semChamado = await item(projeto.id, "Sem Chamado");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  for (const id of [a, b, c, semChamado]) await moverItemParaSprint(ctx, admin, id, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  for (const id of [a, b, semChamado]) await mudarStatusDoItem(ctx, davi, id, "concluido");
  enviados.length = 0;

  await encerrarSprint(ctx, admin, sprint.id);

  const [encerrada] = (await obterProgressoDasSprints(ctx, nina, projeto.id)).encerradas;
  expect(encerrada.entregues).toEqual([{ id: pronto, numero: 1, titulo: "Guia sem carimbo" }]);
  const notas = enviados.filter((mensagem) => mensagem.assunto.includes("o que ficou pronto"));
  expect(notas.map((mensagem) => mensagem.para)).toEqual(["nina@exemplo.com"]);
  expect(notas[0].texto).toContain("#1 Guia sem carimbo");
  expect(notas[0].texto).not.toContain("Relatório lento");
});

test("Chamado que chegou a Em homologação e voltou ao desenvolvimento fica fora das Notas", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id, "Guia sem carimbo");
  const a = await item(projeto.id, "A", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, a, "concluido");
  await mudarStatusDoItem(ctx, admin, a, "em_andamento");

  await encerrarSprint(ctx, admin, sprint.id);

  expect((await obterProgressoDasSprints(ctx, nina, projeto.id)).encerradas[0].entregues).toEqual([]);
});

test("Sprint sem Chamado entregue grava Notas vazias e não envia e-mail", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await iniciarSprint(ctx, admin, sprint.id);
  enviados.length = 0;

  await encerrarSprint(ctx, admin, sprint.id);

  expect((await obterProgressoDasSprints(ctx, nina, projeto.id)).encerradas[0].entregues).toEqual([]);
  expect(enviados).toEqual([]);
});
