import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { AcessoNegado } from "./contexto";
import { cancelarItem } from "./itens";
import { obterProgressoDasSprints } from "./progresso";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, encerrarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const primeira = { inicio: "2026-02-02", fim: "2026-02-13" };
const segunda = { inicio: "2026-02-16", fim: "2026-02-27" };

async function sprintAtivaCom(projetoId: string, dados: typeof primeira, ...itemIds: string[]) {
  const admin = await administrador();
  const sprint = await criarSprint(ctx, admin, { projetoId, ...dados });
  for (const itemId of itemIds) await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  return sprint.id;
}

test("o negócio vê a Sprint ativa com datas, Progresso e os Chamados contemplados", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const guia = await chamadoAceito(nina, projeto.id, "Guia não emite");
  const relatorio = await chamadoAceito(nina, projeto.id, "Relatório novo");
  await chamadoAceito(nina, projeto.id, "Fora da Sprint");
  const a = await item(projeto.id, "A", guia);
  const b = await item(projeto.id, "B", guia);
  const c = await item(projeto.id, "C", relatorio);
  const d = await item(projeto.id, "D", relatorio);
  await sprintAtivaCom(projeto.id, primeira, a, b, c, d);
  await mudarStatusDoItem(ctx, admin, a, "concluido");

  expect(await obterProgressoDasSprints(ctx, nina, projeto.id)).toEqual({
    ativa: {
      nome: "Sprint #1",
      inicio: "2026-02-02",
      fim: "2026-02-13",
      progresso: 25,
      chamados: [
        { id: guia, numero: 1, titulo: "Guia não emite", status: "em_desenvolvimento" },
        { id: relatorio, numero: 2, titulo: "Relatório novo", status: "planejado" },
      ],
    },
    encerradas: [],
  });
});

test("Itens sem Chamado contam no Progresso sem aparecer de nenhuma outra forma", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const doChamado = await item(projeto.id, "Do Chamado", chamadoId);
  const interno1 = await item(projeto.id, "Dívida técnica secreta");
  const interno2 = await item(projeto.id, "Outra tarefa interna");
  await sprintAtivaCom(projeto.id, primeira, doChamado, interno1, interno2);
  await mudarStatusDoItem(ctx, admin, doChamado, "concluido");

  const visto = await obterProgressoDasSprints(ctx, nina, projeto.id);

  // 1 de 3 concluído: os dois Itens internos entram no total
  expect(visto.ativa?.progresso).toBe(33);
  // tirando o percentual, nada do que o negócio recebe muda com os Itens internos
  expect(JSON.stringify(visto)).not.toContain("secreta");
  expect(JSON.stringify(visto)).not.toContain("interna");
  expect(Object.keys(visto.ativa!).sort()).toEqual(["chamados", "fim", "inicio", "nome", "progresso"]);
  expect(visto.ativa?.chamados).toHaveLength(1);
});

test("Itens cancelados ficam fora do Progresso, e Sprint sem Itens tem Progresso zero", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const a = await item(projeto.id, "A");
  const b = await item(projeto.id, "B");
  await sprintAtivaCom(projeto.id, primeira, a, b);
  await mudarStatusDoItem(ctx, admin, a, "concluido");
  await cancelarItem(ctx, admin, b);
  expect((await obterProgressoDasSprints(ctx, nina, projeto.id)).ativa?.progresso).toBe(100);

  const vazio = await projetoCom("Folha", nina);
  await sprintAtivaCom(vazio.id, primeira);
  expect((await obterProgressoDasSprints(ctx, nina, vazio.id)).ativa).toMatchObject({
    progresso: 0,
    chamados: [],
  });
});

test("Projeto sem Sprint ativa não tem Sprint ativa a mostrar, e Sprints só planejadas não aparecem", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const a = await item(projeto.id, "A", chamadoId);
  const planejada = await criarSprint(ctx, admin, { projetoId: projeto.id, ...primeira });
  await moverItemParaSprint(ctx, admin, a, planejada.id);

  expect(await obterProgressoDasSprints(ctx, nina, projeto.id)).toEqual({ ativa: null, encerradas: [] });
});

test("as Sprints encerradas mostram os Chamados que tiveram Itens concluídos nelas, da mais recente à mais antiga", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const entregue = await chamadoAceito(nina, projeto.id, "Entregue");
  const naoEntregue = await chamadoAceito(nina, projeto.id, "Não entregue");
  const a = await item(projeto.id, "A", entregue);
  const b = await item(projeto.id, "B", naoEntregue);
  await item(projeto.id, "Interno concluído");
  const s1 = await sprintAtivaCom(projeto.id, primeira, a, b);
  await mudarStatusDoItem(ctx, admin, a, "concluido");
  await encerrarSprint(ctx, admin, s1);
  const s2 = await sprintAtivaCom(projeto.id, segunda, b);
  await mudarStatusDoItem(ctx, admin, b, "concluido");
  await encerrarSprint(ctx, admin, s2);

  expect(await obterProgressoDasSprints(ctx, nina, projeto.id)).toEqual({
    ativa: null,
    encerradas: [
      {
        nome: "Sprint #2",
        inicio: "2026-02-16",
        fim: "2026-02-27",
        chamados: [{ id: naoEntregue, numero: 2, titulo: "Não entregue", status: "em_homologacao" }],
        entregues: [{ id: naoEntregue, numero: 2, titulo: "Não entregue" }],
      },
      {
        nome: "Sprint #1",
        inicio: "2026-02-02",
        fim: "2026-02-13",
        chamados: [{ id: entregue, numero: 1, titulo: "Entregue", status: "em_homologacao" }],
        entregues: [{ id: entregue, numero: 1, titulo: "Entregue" }],
      },
    ],
  });
});

test("o Time também vê o Progresso; quem não está vinculado ao Projeto, não", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", nina, davi);
  await sprintAtivaCom(projeto.id, primeira);

  for (const vinculado of [nina, davi, await administrador()]) {
    expect((await obterProgressoDasSprints(ctx, vinculado, projeto.id)).ativa?.nome).toBe("Sprint #1");
  }
  for (const estranho of [bia, eva]) {
    await expect(obterProgressoDasSprints(ctx, estranho, projeto.id)).rejects.toThrow(AcessoNegado);
  }
});

test("o Progresso só mostra 100% quando tudo terminou, e só mostra 0% quando nada terminou", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const itens = [];
  for (let i = 0; i < 3; i++) itens.push(await item(projeto.id, `Item ${i}`));
  await sprintAtivaCom(projeto.id, primeira, ...itens);
  const progresso = async () => (await obterProgressoDasSprints(ctx, nina, projeto.id)).ativa?.progresso;

  expect(await progresso()).toBe(0);
  await mudarStatusDoItem(ctx, admin, itens[0], "concluido");
  await mudarStatusDoItem(ctx, admin, itens[1], "concluido");
  // 2 de 3 é 66,7%: arredondar para cima sugeriria mais do que foi feito
  expect(await progresso()).toBe(66);
  await mudarStatusDoItem(ctx, admin, itens[2], "concluido");
  expect(await progresso()).toBe(100);
});
