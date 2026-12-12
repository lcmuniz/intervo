import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { aceitarHomologacao } from "./homologacao";
import { listarBacklog, obterItem } from "./itens";
import { arquivarProjeto } from "./projetos";
import { mudarStatusDoItem } from "./quadro";
import { reabrirChamado } from "./reabertura";
import { criarSprint, encerrarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";
import { recusarChamado } from "./triagem";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const novoItem = { titulo: "Ajuste pedido na Reabertura", descricao: "", tipo: "defeito" } as const;

/** Um Chamado Concluído: um Item dele concluído em uma Sprint ativa. Devolve os ids. */
async function chamadoConcluido(solicitante: Usuario, projetoId: string) {
  const admin = await administrador();
  const chamadoId = await chamadoAceito(solicitante, projetoId);
  const itemId = await item(projetoId, "Corrigir tela", chamadoId);
  const sprint = await criarSprint(ctx, admin, {
    projetoId,
    inicio: "2026-02-02",
    fim: "2026-02-13",
  });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, itemId, "concluido");
  await aceitarHomologacao(ctx, admin, chamadoId);
  return { chamadoId, itemId, sprintId: sprint.id };
}

async function chamadoRecusado(solicitante: Usuario, projetoId: string) {
  const { id } = await abrirChamado(ctx, solicitante, {
    projetoId,
    titulo: "Pedido",
    descricao: "x",
    tipo: "funcionalidade",
    urgencia: "baixa",
  });
  await recusarChamado(ctx, await administrador(), id, { motivo: "Fora do escopo." });
  return id;
}

test("o Administrador reabre um Chamado Recusado, que volta a Em análise", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoRecusado(nina, projeto.id);

  await reabrirChamado(ctx, admin, chamadoId);

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado).toMatchObject({ status: "em_analise", recusa: null, podeReabrir: false });
  // o motivo da Recusa anterior continua na Linha do tempo, seguido da Reabertura
  expect(chamado.linhaDoTempo.slice(-2)).toEqual([
    expect.objectContaining({ statusNovo: "recusado", detalhe: "Fora do escopo." }),
    expect.objectContaining({
      autor: "Ana Admin",
      statusAnterior: "recusado",
      statusNovo: "em_analise",
      detalhe: "Reabertura",
      em: new Date("2026-01-05T12:00:00Z"),
    }),
  ]);
});

test("um Chamado reaberto depois de Recusado pode receber Itens", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoRecusado(nina, projeto.id);
  await reabrirChamado(ctx, admin, chamadoId);

  await item(projeto.id, "Agora sim", chamadoId);

  expect((await obterChamado(ctx, nina, chamadoId)).itens).toHaveLength(1);
});

test("reabrir um Chamado Concluído criando um Item novo", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoConcluido(nina, projeto.id);

  await reabrirChamado(ctx, admin, chamadoId, { novoItem });

  const chamado = await obterChamado(ctx, nina, chamadoId);
  // um Item concluído e outro no Backlog: é o que a derivação calcula
  expect(chamado.status).toBe("em_desenvolvimento");
  expect(chamado.itens).toEqual([
    expect.objectContaining({ titulo: "Corrigir tela", status: "concluido" }),
    expect.objectContaining({ titulo: "Ajuste pedido na Reabertura", status: "a_fazer", sprint: null }),
  ]);
  expect(chamado.linhaDoTempo.slice(-2)).toEqual([
    expect.objectContaining({ tipo: "item_vinculado", item: "Ajuste pedido na Reabertura" }),
    expect.objectContaining({
      autor: "Ana Admin",
      statusAnterior: "concluido",
      statusNovo: "em_desenvolvimento",
      detalhe: "Reabertura",
    }),
  ]);
  expect((await listarBacklog(ctx, admin, projeto.id)).map((i) => i.titulo)).toEqual([
    "Ajuste pedido na Reabertura",
  ]);
});

test("reabrir um Chamado Concluído devolvendo um Item existente a A fazer", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId, itemId } = await chamadoConcluido(nina, projeto.id);

  await reabrirChamado(ctx, admin, chamadoId, { itemId });

  // a Sprint do Item ainda está ativa: ele fica nela, de volta a A fazer
  expect(await obterItem(ctx, admin, itemId)).toMatchObject({
    status: "a_fazer",
    sprint: { nome: "Sprint #1" },
  });
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "planejado",
    previsao: "2026-02-13",
  });
});

test("o Item reaberto de uma Sprint já encerrada volta ao Backlog", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId, itemId, sprintId } = await chamadoConcluido(nina, projeto.id);
  await encerrarSprint(ctx, admin, sprintId);

  await reabrirChamado(ctx, admin, chamadoId, { itemId });

  expect(await obterItem(ctx, admin, itemId)).toMatchObject({ status: "a_fazer", sprint: null });
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "em_analise",
    previsao: null,
  });
});

test("reabrir um Chamado Concluído sem criar nem reabrir um Item é recusado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoConcluido(nina, projeto.id);
  const outroProjeto = await projetoCom("Folha");
  const itemDeFora = await item(outroProjeto.id, "De fora");

  await expect(reabrirChamado(ctx, admin, chamadoId)).rejects.toThrow(
    "Para reabrir um Chamado Concluído, crie um Item ou reabra um existente.",
  );
  await expect(reabrirChamado(ctx, admin, chamadoId, { itemId: itemDeFora })).rejects.toThrow(
    "O Item a reabrir precisa ser um Item Concluído deste Chamado.",
  );
  await expect(reabrirChamado(ctx, admin, chamadoId, { itemId: "x" })).rejects.toThrow(
    "O Item a reabrir precisa ser um Item Concluído deste Chamado.",
  );
  await expect(
    reabrirChamado(ctx, admin, chamadoId, { novoItem: { ...novoItem, titulo: " " } }),
  ).rejects.toThrow("Informe o título.");
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("concluido");
});

test("só Chamado Concluído ou Recusado pode ser reaberto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const emAnalise = await chamadoAceito(nina, projeto.id);
  const aberto = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Aberto",
    descricao: "x",
    tipo: "problema",
    urgencia: "baixa",
  });

  for (const id of [emAnalise, aberto.id]) {
    await expect(reabrirChamado(ctx, admin, id, { novoItem })).rejects.toThrow(
      "Só um Chamado Concluído ou Recusado pode ser reaberto.",
    );
  }
});

test("o Chamado informa só ao Administrador que pode ser reaberto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const { chamadoId } = await chamadoConcluido(nina, projeto.id);

  expect((await obterChamado(ctx, admin, chamadoId)).podeReabrir).toBe(true);
  expect((await obterChamado(ctx, davi, chamadoId)).podeReabrir).toBe(false);
  expect((await obterChamado(ctx, nina, chamadoId)).podeReabrir).toBe(false);
});

test("Desenvolvedor e Usuário de negócio não reabrem; em Projeto arquivado ninguém reabre", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const { chamadoId, itemId } = await chamadoConcluido(nina, projeto.id);

  await expect(reabrirChamado(ctx, davi, chamadoId, { itemId })).rejects.toThrow(AcessoNegado);
  await expect(reabrirChamado(ctx, nina, chamadoId, { itemId })).rejects.toThrow(AcessoNegado);
  await arquivarProjeto(ctx, admin, projeto.id);
  await expect(reabrirChamado(ctx, admin, chamadoId, { itemId })).rejects.toThrow(
    "Este Projeto está arquivado.",
  );
  expect((await obterChamado(ctx, admin, chamadoId)).status).toBe("concluido");
});
