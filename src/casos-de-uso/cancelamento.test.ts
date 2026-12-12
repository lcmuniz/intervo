import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { cancelarChamado } from "./cancelamento";
import { abrirChamado, obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { aceitarHomologacao } from "./homologacao";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";
import { recusarChamado } from "./triagem";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const chamadoAberto = async (solicitante: Parameters<typeof abrirChamado>[1], projetoId: string) =>
  (
    await abrirChamado(ctx, solicitante, {
      projetoId,
      titulo: "Erro ao emitir guia",
      descricao: "Tela em branco.",
      tipo: "problema",
      urgencia: "alta",
    })
  ).id;

test("qualquer Usuário de negócio do Projeto cancela, com motivo e registro de quem cancelou", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const otavio = await usuarioDeNegocio("Otto");
  const projeto = await projetoCom("Portal", nina, otavio);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  await item(projeto.id, "Corrigir tela", chamadoId);

  expect(await obterChamado(ctx, otavio, chamadoId)).toMatchObject({ podeCancelar: true });
  await cancelarChamado(ctx, otavio, chamadoId, { motivo: "  Não precisamos mais.  " });

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado).toMatchObject({
    status: "cancelado",
    previsao: null,
    podeCancelar: false,
    podeReceberItens: false,
    cancelamento: {
      motivo: "Não precisamos mais.",
      em: expect.any(Date),
      por: { id: otavio.id, nome: "Otto" },
    },
  });
  expect(chamado.linhaDoTempo.at(-1)).toMatchObject({
    statusAnterior: "em_analise",
    statusNovo: "cancelado",
    autor: "Otto",
    detalhe: "Não precisamos mais.",
  });
  // os Itens ficam como estavam: o Time decide o que fazer com eles
  expect(chamado.itens).toEqual([expect.objectContaining({ cancelado: false })]);
});

test("cancela Chamado Aberto e Recusado; o motivo é obrigatório", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  const aberto = await chamadoAberto(nina, projeto.id);
  await expect(cancelarChamado(ctx, nina, aberto, { motivo: "   " })).rejects.toThrow(
    "Informe o motivo do Cancelamento.",
  );
  await cancelarChamado(ctx, nina, aberto, { motivo: "Aberto por engano." });
  expect(await obterChamado(ctx, nina, aberto)).toMatchObject({ status: "cancelado" });
  await expect(cancelarChamado(ctx, nina, aberto, { motivo: "De novo." })).rejects.toThrow(
    "Este Chamado já foi cancelado.",
  );

  const recusado = await chamadoAberto(nina, projeto.id);
  await recusarChamado(ctx, admin, recusado, { motivo: "Fora do escopo." });
  await cancelarChamado(ctx, nina, recusado, { motivo: "Desistimos." });
  expect(await obterChamado(ctx, nina, recusado)).toMatchObject({
    status: "cancelado",
    recusa: null,
    podeReabrir: false,
  });
});

test("Chamado Concluído não pode ser cancelado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const itemId = await item(projeto.id, "Corrigir tela", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, itemId, "concluido");

  // Em homologação ainda pode; depois do aceite, não
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ podeCancelar: true });
  await aceitarHomologacao(ctx, nina, chamadoId);
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({ podeCancelar: false });
  await expect(cancelarChamado(ctx, nina, chamadoId, { motivo: "Tarde demais." })).rejects.toThrow(
    "Um Chamado Concluído não pode ser cancelado.",
  );
});

test("Time, Administrador e negócio de outro Projeto não cancelam", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const externo = await usuarioDeNegocio("Bia");
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, gil, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);

  for (const ator of [admin, gil, davi, externo]) {
    await expect(cancelarChamado(ctx, ator, chamadoId, { motivo: "Não." })).rejects.toThrow(AcessoNegado);
  }
  expect(await obterChamado(ctx, gil, chamadoId)).toMatchObject({ status: "em_analise", podeCancelar: false });
});
