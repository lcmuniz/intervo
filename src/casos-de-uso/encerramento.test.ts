import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { cancelarItem, listarBacklog, obterItem } from "./itens";
import { arquivarProjeto } from "./projetos";
import { mudarStatusDoItem, obterQuadro } from "./quadro";
import {
  criarSprint,
  encerrarSprint,
  iniciarSprint,
  listarSprints,
  moverItemParaSprint,
} from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const primeira = { nome: "Sprint 1", inicio: "2026-02-02", fim: "2026-02-13" };
const segunda = { nome: "Sprint 2", inicio: "2026-02-16", fim: "2026-02-27" };
const titulos = (itens: { titulo: string }[]) => itens.map((i) => i.titulo);

async function sprintAtivaCom(projetoId: string, ...itemIds: string[]) {
  const admin = await administrador();
  const sprint = await criarSprint(ctx, admin, { projetoId, ...primeira });
  for (const itemId of itemIds) await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  return sprint;
}

test("encerrar devolve ao Backlog os Itens não concluídos e mantém os concluídos na Sprint", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const pronto = await item(projeto.id, "Pronto");
  const andando = await item(projeto.id, "Andando");
  const parado = await item(projeto.id, "Parado");
  const sprint = await sprintAtivaCom(projeto.id, pronto, andando, parado);
  await mudarStatusDoItem(ctx, davi, pronto, "concluido");
  await mudarStatusDoItem(ctx, davi, andando, "em_andamento");

  await encerrarSprint(ctx, davi, sprint.id);

  expect(titulos(await listarBacklog(ctx, davi, projeto.id))).toEqual(["Andando", "Parado"]);
  expect(await listarSprints(ctx, davi, projeto.id)).toEqual([
    expect.objectContaining({
      nome: "Sprint 1",
      situacao: "encerrada",
      itens: [expect.objectContaining({ titulo: "Pronto", status: "concluido" })],
    }),
  ]);
  // os devolvidos mantêm o status que tinham
  expect(await obterItem(ctx, davi, andando)).toMatchObject({ status: "em_andamento", sprint: null });
  expect(await obterItem(ctx, davi, parado)).toMatchObject({ status: "a_fazer", sprint: null });
  expect((await obterQuadro(ctx, davi, projeto.id)).sprint).toBeNull();
});

test("só a Sprint ativa é encerrada, e uma encerrada não volta", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const a = await item(projeto.id, "A");
  const ativa = await sprintAtivaCom(projeto.id);
  const planejada = await criarSprint(ctx, admin, { projetoId: projeto.id, ...segunda });

  await expect(encerrarSprint(ctx, admin, planejada.id)).rejects.toThrow(
    "Só a Sprint ativa pode ser encerrada.",
  );
  await encerrarSprint(ctx, admin, ativa.id);

  await expect(encerrarSprint(ctx, admin, ativa.id)).rejects.toThrow(
    "Só a Sprint ativa pode ser encerrada.",
  );
  await expect(iniciarSprint(ctx, admin, ativa.id)).rejects.toThrow(
    "Só uma Sprint planejada pode ser iniciada.",
  );
  await expect(moverItemParaSprint(ctx, admin, a, ativa.id)).rejects.toThrow(
    "Uma Sprint encerrada não recebe Itens.",
  );
});

test("depois do encerramento, outra Sprint do Projeto pode ser iniciada", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const ativa = await sprintAtivaCom(projeto.id);
  const proxima = await criarSprint(ctx, admin, { projetoId: projeto.id, ...segunda });

  await encerrarSprint(ctx, admin, ativa.id);
  await iniciarSprint(ctx, admin, proxima.id);

  expect((await obterQuadro(ctx, admin, projeto.id)).sprint).toMatchObject({ nome: "Sprint 2" });
});

test("Chamado com um Item concluído e outro devolvido fica Em desenvolvimento, sem Previsão", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const pronto = await item(projeto.id, "Pronto", chamadoId);
  const parado = await item(projeto.id, "Parado", chamadoId);
  const sprint = await sprintAtivaCom(projeto.id, pronto, parado);
  await mudarStatusDoItem(ctx, admin, pronto, "concluido");
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "em_desenvolvimento",
    previsao: "2026-02-13",
  });

  await encerrarSprint(ctx, admin, sprint.id);

  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "em_desenvolvimento",
    previsao: null,
    itens: [
      expect.objectContaining({ titulo: "Pronto", status: "concluido", sprint: "Sprint 1" }),
      expect.objectContaining({ titulo: "Parado", status: "a_fazer", sprint: null }),
    ],
  });
});

test("Chamado só planejado volta a Em análise quando a Sprint encerra sem ele ser tocado, com registro", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const sprint = await sprintAtivaCom(projeto.id, a);

  await encerrarSprint(ctx, davi, sprint.id);

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado).toMatchObject({ status: "em_analise", previsao: null });
  expect(chamado.linhaDoTempo.at(-1)).toMatchObject({
    autor: "Davi",
    statusAnterior: "planejado",
    statusNovo: "em_analise",
  });
});

test("Chamado concluído continua Concluído depois do encerramento, sem novo registro", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const sprint = await sprintAtivaCom(projeto.id, a);
  await mudarStatusDoItem(ctx, admin, a, "concluido");
  const antes = (await obterChamado(ctx, nina, chamadoId)).linhaDoTempo.length;

  await encerrarSprint(ctx, admin, sprint.id);

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado.status).toBe("concluido");
  expect(chamado.linhaDoTempo).toHaveLength(antes);
});

test("Item cancelado dentro da Sprint não volta ao Backlog no encerramento", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const cancelado = await item(projeto.id, "Cancelado");
  const sprint = await sprintAtivaCom(projeto.id, cancelado);
  await cancelarItem(ctx, admin, cancelado);

  await encerrarSprint(ctx, admin, sprint.id);

  expect(await listarBacklog(ctx, admin, projeto.id)).toEqual([]);
});

test("o Usuário de negócio e o Desenvolvedor de fora não encerram Sprint; Projeto arquivado também não", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", nina);
  const sprint = await sprintAtivaCom(projeto.id);

  await expect(encerrarSprint(ctx, nina, sprint.id)).rejects.toThrow(AcessoNegado);
  await expect(encerrarSprint(ctx, eva, sprint.id)).rejects.toThrow(AcessoNegado);
  await arquivarProjeto(ctx, admin, projeto.id);
  await expect(encerrarSprint(ctx, admin, sprint.id)).rejects.toThrow(
    "Este Projeto está arquivado.",
  );
});

test("encerrar ao mesmo tempo em que Itens entram na Sprint e mudam de coluna não deixa Item pendente preso nela", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const dentro = await item(projeto.id, "Dentro", chamadoId);
  const entrando = await item(projeto.id, "Entrando", chamadoId);
  const interno = await item(projeto.id, "Interno");
  const sprint = await sprintAtivaCom(projeto.id, dentro, interno);

  // cada operação pode ganhar ou perder a corrida; o que importa é o estado final
  await Promise.allSettled([
    encerrarSprint(ctx, admin, sprint.id),
    moverItemParaSprint(ctx, admin, entrando, sprint.id),
    mudarStatusDoItem(ctx, admin, dentro, "em_andamento"),
    mudarStatusDoItem(ctx, admin, interno, "em_revisao"),
  ]);

  const [encerrada] = await listarSprints(ctx, admin, projeto.id);
  expect(encerrada.situacao).toBe("encerrada");
  expect(encerrada.itens.filter((i) => i.status !== "concluido")).toEqual([]);
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ previsao: null });
});
