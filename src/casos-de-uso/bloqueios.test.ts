import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { adicionarBloqueio, removerBloqueio } from "./bloqueios";
import { AcessoNegado } from "./contexto";
import { cancelarItem, criarItem, listarBacklog, obterItem } from "./itens";
import { mudarStatusDoItem, obterQuadro } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

async function tresItens() {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const criar = (titulo: string) => criarItem(ctx, admin, { projetoId: projeto.id, titulo, descricao: "", tipo: "tarefa_tecnica" });
  return { admin, projeto, a: await criar("A"), b: await criar("B"), c: await criar("C") };
}

test("ciclos diretos e indiretos são recusados, e um Item não bloqueia a si mesmo", async () => {
  const { admin, a, b, c } = await tresItens();
  await adicionarBloqueio(ctx, admin, a.id, b.numero);
  await adicionarBloqueio(ctx, admin, b.id, c.numero);

  await expect(adicionarBloqueio(ctx, admin, b.id, a.numero)).rejects.toThrow(/ciclo/);
  await expect(adicionarBloqueio(ctx, admin, c.id, a.numero)).rejects.toThrow(/ciclo/);
  await expect(adicionarBloqueio(ctx, admin, a.id, a.numero)).rejects.toThrow(/si mesmo/);
  await expect(adicionarBloqueio(ctx, admin, a.id, 999)).rejects.toThrow(/Item/);
  // repetir o mesmo bloqueio não faz nada
  await adicionarBloqueio(ctx, admin, a.id, b.numero);
  expect((await obterItem(ctx, admin, a.id)).bloqueadores.map((x) => x.numero)).toEqual([b.numero]);
});

test("o selo segue o status do bloqueador: some quando ele é concluído ou cancelado", async () => {
  const { admin, projeto, a, b, c } = await tresItens();
  await adicionarBloqueio(ctx, admin, a.id, b.numero);
  await adicionarBloqueio(ctx, admin, a.id, c.numero);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  for (const item of [a, b]) await moverItemParaSprint(ctx, admin, item.id, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);

  const noQuadro = async () => (await obterQuadro(ctx, admin, projeto.id)).colunas.a_fazer.find((i) => i.id === a.id)!;
  expect((await noQuadro()).bloqueadoPor).toEqual([b.numero, c.numero]);

  await mudarStatusDoItem(ctx, admin, b.id, "concluido");
  await cancelarItem(ctx, admin, c.id);

  expect((await noQuadro()).bloqueadoPor).toEqual([]);
  expect((await obterItem(ctx, admin, a.id)).bloqueadores.map((x) => x.pendente)).toEqual([false, false]);
});

test("Item bloqueado pode ir para Em andamento, e a resposta avisa quem ainda bloqueia", async () => {
  const { admin, projeto, a, b } = await tresItens();
  await adicionarBloqueio(ctx, admin, a.id, b.numero);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, a.id, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);

  expect(await mudarStatusDoItem(ctx, admin, a.id, "em_andamento")).toEqual({ bloqueadoPor: [b.numero] });
});

test("o Backlog mostra os bloqueios; remover o bloqueio tira o selo", async () => {
  const { admin, projeto, a, b } = await tresItens();
  await adicionarBloqueio(ctx, admin, a.id, b.numero);
  expect((await listarBacklog(ctx, admin, projeto.id)).map((i) => i.bloqueadoPor)).toEqual([[b.numero], [], []]);

  await removerBloqueio(ctx, admin, a.id, b.id);

  expect((await listarBacklog(ctx, admin, projeto.id))[0].bloqueadoPor).toEqual([]);
});

test("bloqueador encerrado é recusado e quem não é do Time não bloqueia", async () => {
  const { admin, a, b } = await tresItens();
  const nina = await usuarioDeNegocio("Nina");
  const intruso = await desenvolvedor("Fora");
  await cancelarItem(ctx, admin, b.id);

  await expect(adicionarBloqueio(ctx, admin, a.id, b.numero)).rejects.toThrow(/encerrado/);
  await expect(adicionarBloqueio(ctx, nina, a.id, b.numero)).rejects.toThrow(AcessoNegado);
  await expect(adicionarBloqueio(ctx, intruso, a.id, b.numero)).rejects.toThrow(AcessoNegado);
});
