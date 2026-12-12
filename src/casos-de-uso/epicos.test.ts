import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { listarAlteracoesDoItem } from "./alteracoes";
import { obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import {
  criarEpico,
  editarEpico,
  encerrarEpico,
  listarEpicos,
  obterEpico,
  progressoDoEpico,
} from "./epicos";
import { cancelarItem, criarItem, editarItem, listarBacklog } from "./itens";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito } = cenario(ctx, administrador);

const novoItem = (projetoId: string, titulo: string, extra: object = {}) =>
  administrador().then((admin) =>
    criarItem(ctx, admin, { projetoId, titulo, descricao: "", tipo: "historia", ...extra }),
  );

test("progresso por pontos quando há estimativa; por Itens quando não há", () => {
  expect(
    progressoDoEpico([
      { pontos: 3, status: "concluido" },
      { pontos: 5, status: "em_andamento" },
      { pontos: null, status: "concluido" },
    ]),
  ).toEqual({ unidade: "pontos", concluidos: 3, total: 8, percentual: 37 });
  expect(
    progressoDoEpico([
      { pontos: null, status: "concluido" },
      { pontos: null, status: "a_fazer" },
    ]),
  ).toEqual({ unidade: "itens", concluidos: 1, total: 2, percentual: 50 });
  expect(progressoDoEpico([])).toEqual({ unidade: "itens", concluidos: 0, total: 0, percentual: 0 });
});

test("o Time cria Épicos numerados por Projeto e agrupa Itens neles", async () => {
  const davi = await desenvolvedor("Davi");
  const portal = await projetoCom("Portal", davi);
  const folha = await projetoCom("Folha", davi);
  const e1 = await criarEpico(ctx, davi, { projetoId: portal.id, titulo: "Emissão de guias", descricao: "" });
  const e2 = await criarEpico(ctx, davi, { projetoId: portal.id, titulo: "Relatórios", descricao: "" });
  const outro = await criarEpico(ctx, davi, { projetoId: folha.id, titulo: "Férias", descricao: "" });
  expect([e1.numero, e2.numero, outro.numero]).toEqual([1, 2, 1]);

  await novoItem(portal.id, "Tela de emissão", { epicoId: e1.id, pontos: 3 });
  await novoItem(portal.id, "Fora do Épico");
  await expect(novoItem(portal.id, "Errado", { epicoId: outro.id })).rejects.toThrow(/Épico/);

  expect((await listarBacklog(ctx, davi, portal.id, e1.id)).map((i) => i.titulo)).toEqual(["Tela de emissão"]);
  expect((await listarBacklog(ctx, davi, portal.id)).map((i) => i.epico?.numero ?? null)).toEqual([1, null]);
  expect((await listarEpicos(ctx, davi, portal.id)).map((e) => [e.numero, e.progresso.total])).toEqual([
    [1, 3],
    [2, 0],
  ]);
});

test("Item cancelado sai da conta do progresso", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const epico = await criarEpico(ctx, admin, { projetoId: projeto.id, titulo: "Guias", descricao: "" });
  const feito = await novoItem(projeto.id, "Feito", { epicoId: epico.id });
  const cancelado = await novoItem(projeto.id, "Desistimos", { epicoId: epico.id });
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, feito.id, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, feito.id, "concluido");
  await cancelarItem(ctx, admin, cancelado.id);

  const resultado = await obterEpico(ctx, admin, epico.id);

  expect(resultado.itens.map((i) => i.titulo)).toEqual(["Feito"]);
  expect(resultado.progresso).toMatchObject({ unidade: "itens", concluidos: 1, total: 1, percentual: 100 });
});

test("Épico encerrado não recebe Itens novos, mas os que tem continuam nele", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const epico = await criarEpico(ctx, admin, { projetoId: projeto.id, titulo: "Guias", descricao: "" });
  const item = await novoItem(projeto.id, "Tela", { epicoId: epico.id });
  await encerrarEpico(ctx, admin, epico.id);

  await expect(novoItem(projeto.id, "Outra", { epicoId: epico.id })).rejects.toThrow(/encerrado/);
  await editarItem(ctx, admin, item.id, { titulo: "Tela nova", descricao: "", tipo: "historia", epicoId: epico.id });
  expect((await listarEpicos(ctx, admin, projeto.id))[0]).toMatchObject({ encerrado: true });

  await encerrarEpico(ctx, admin, epico.id, false);
  await novoItem(projeto.id, "Outra", { epicoId: epico.id });
});

test("trocar o Épico do Item entra no Registro de alterações", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const epico = await criarEpico(ctx, admin, { projetoId: projeto.id, titulo: "Guias", descricao: "" });
  const item = await novoItem(projeto.id, "Tela");
  await editarItem(ctx, admin, item.id, { titulo: "Tela", descricao: "", tipo: "historia", epicoId: epico.id });

  expect((await listarAlteracoesDoItem(ctx, admin, item.id)).map((a) => [a.campo, a.valorAnterior, a.valorNovo])).toEqual([
    ["epico", null, "E-1 Guias"],
  ]);
});

test("o negócio vê no Chamado os Épicos dos seus Itens, mas não acessa os Épicos", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const epico = await criarEpico(ctx, admin, { projetoId: projeto.id, titulo: "Guias", descricao: "" });
  await novoItem(projeto.id, "Tela", { epicoId: epico.id, chamadoId, pontos: 2 });

  expect((await obterChamado(ctx, nina, chamadoId)).epicos).toEqual([
    {
      id: epico.id,
      numero: 1,
      titulo: "Guias",
      encerrado: false,
      progresso: { unidade: "pontos", concluidos: 0, total: 2, percentual: 0 },
    },
  ]);
  await expect(listarEpicos(ctx, nina, projeto.id)).rejects.toThrow(AcessoNegado);
  await expect(obterEpico(ctx, nina, epico.id)).rejects.toThrow(AcessoNegado);
  await expect(editarEpico(ctx, nina, epico.id, { titulo: "X", descricao: "" })).rejects.toThrow(AcessoNegado);
});
