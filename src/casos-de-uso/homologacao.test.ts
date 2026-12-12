import { expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { obterChamado } from "./chamados";
import { chamados } from "@/db/esquema";
import { AcessoNegado } from "./contexto";
import { aceitarHomologacao, reprovarHomologacao } from "./homologacao";
import { listarBacklog } from "./itens";
import { mudarStatusDoItem } from "./quadro";
import { reabrirChamado } from "./reabertura";
import { criarSprint, iniciarSprint, listarSprints, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

/** Um Chamado com o único Item concluído em uma Sprint ativa: espera a homologação. */
async function chamadoEmHomologacao(solicitante: Usuario, projetoId: string) {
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
  return { chamadoId, itemId };
}

test("com todos os Itens concluídos, o Chamado fica Em homologação, não Concluído", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado).toMatchObject({ status: "em_homologacao", previsao: null, podeHomologar: true });
  expect(chamado.linhaDoTempo.at(-1)).toMatchObject({ statusNovo: "em_homologacao" });
});

test("o Solicitante aceita a homologação e o Chamado fica Concluído", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  await aceitarHomologacao(ctx, nina, chamadoId);

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado).toMatchObject({
    status: "concluido",
    podeHomologar: false,
    homologacao: { em: expect.any(Date), por: { id: nina.id, nome: "Nina" } },
  });
  expect(chamado.linhaDoTempo.at(-1)).toMatchObject({
    statusAnterior: "em_homologacao",
    statusNovo: "concluido",
    autor: "Nina",
  });
});

test("qualquer Usuário de negócio vinculado ao Projeto pode homologar, com registro de quem homologou", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const otavio = await usuarioDeNegocio("Otávio");
  const projeto = await projetoCom("Portal", nina, otavio);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  expect(await obterChamado(ctx, otavio, chamadoId)).toMatchObject({
    status: "em_homologacao",
    podeHomologar: true,
  });
  await aceitarHomologacao(ctx, otavio, chamadoId);

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado).toMatchObject({
    status: "concluido",
    podeHomologar: false,
    homologacao: { em: expect.any(Date), por: { id: otavio.id, nome: "Otávio" } },
  });
  expect(chamado.linhaDoTempo.at(-1)).toMatchObject({
    statusAnterior: "em_homologacao",
    statusNovo: "concluido",
    autor: "Otávio",
  });
});

test("o Administrador pode aceitar a homologação e fica registrado como quem homologou", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  await aceitarHomologacao(ctx, admin, chamadoId);

  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "concluido",
    homologacao: { por: { id: admin.id, nome: admin.nome } },
  });
});

test("Desenvolvedor, Gerente e negócio de outro Projeto não homologam", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const externo = await usuarioDeNegocio("Bia");
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, gil, davi);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  for (const ator of [davi, gil, externo]) {
    await expect(aceitarHomologacao(ctx, ator, chamadoId)).rejects.toThrow(AcessoNegado);
    await expect(reprovarHomologacao(ctx, ator, chamadoId, { motivo: "x" })).rejects.toThrow(
      AcessoNegado,
    );
  }
  expect(await obterChamado(ctx, davi, chamadoId)).toMatchObject({
    status: "em_homologacao",
    podeHomologar: false,
  });
  expect(await obterChamado(ctx, gil, chamadoId)).toMatchObject({
    status: "em_homologacao",
    podeHomologar: false,
  });
});

test("só se homologa um Chamado Em homologação", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);

  await expect(aceitarHomologacao(ctx, nina, chamadoId)).rejects.toThrow(
    "Só um Chamado Em homologação pode ser aceito ou reprovado.",
  );
  await expect(reprovarHomologacao(ctx, nina, chamadoId, { motivo: "x" })).rejects.toThrow(
    "Só um Chamado Em homologação pode ser aceito ou reprovado.",
  );
});

test("a reprovação exige o motivo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  await expect(reprovarHomologacao(ctx, nina, chamadoId, { motivo: "  " })).rejects.toThrow(
    "Diga o que não ficou como esperado.",
  );
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");
});

test("a reprovação cria um Defeito no Backlog com o motivo e devolve o Chamado ao desenvolvimento", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId, itemId } = await chamadoEmHomologacao(nina, projeto.id);

  await reprovarHomologacao(ctx, nina, chamadoId, { motivo: "O total ainda sai errado." });

  const chamado = await obterChamado(ctx, nina, chamadoId);
  expect(chamado.status).toBe("em_desenvolvimento");
  // o Item concluído continua concluído, na Sprint em que foi feito
  expect(chamado.itens.find((i) => i.id === itemId)).toMatchObject({ status: "concluido" });
  expect(chamado.linhaDoTempo.filter((evento) => evento.tipo === "status").at(-1)).toMatchObject({
    statusAnterior: "em_homologacao",
    statusNovo: "em_desenvolvimento",
    detalhe: "Reprovado na homologação: O total ainda sai errado.",
  });
  const backlog = await listarBacklog(ctx, await administrador(), projeto.id);
  expect(backlog).toHaveLength(1);
  expect(backlog[0]).toMatchObject({ tipo: "defeito", chamado: { id: chamadoId } });
  expect(backlog[0].titulo).toContain("Reprovado na homologação");
});

test("depois de corrigida a reprovação, o Chamado volta a esperar a homologação", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);
  await reprovarHomologacao(ctx, nina, chamadoId, { motivo: "Faltou o total." });
  const [defeito] = await listarBacklog(ctx, admin, projeto.id);
  const [sprint] = await listarSprints(ctx, admin, projeto.id);

  await moverItemParaSprint(ctx, admin, defeito.id, sprint.id);
  await mudarStatusDoItem(ctx, admin, defeito.id, "concluido");

  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");
});

test("um Chamado Concluído reaberto passa de novo pela homologação", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId, itemId } = await chamadoEmHomologacao(nina, projeto.id);
  await aceitarHomologacao(ctx, nina, chamadoId);

  await reabrirChamado(ctx, admin, chamadoId, { itemId });
  expect(await obterChamado(ctx, nina, chamadoId)).toMatchObject({
    status: "planejado",
    homologacao: null,
  });
  await mudarStatusDoItem(ctx, admin, itemId, "concluido");

  // o aceite anterior não vale para o trabalho novo
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");
});

test("o Solicitante é avisado por e-mail quando o Chamado entra em homologação", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  enviados.length = 0;
  await chamadoEmHomologacao(nina, projeto.id);

  expect(enviados.at(-1)).toMatchObject({ para: nina.email });
  expect(enviados.at(-1)!.texto).toContain("Em homologação");
});

test("o aceite leva uma avaliação opcional, registrada na linha do tempo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId } = await chamadoEmHomologacao(nina, projeto.id);

  await expect(aceitarHomologacao(ctx, nina, chamadoId, { nota: 6 })).rejects.toThrow(
    "A nota da avaliação vai de 1 a 5.",
  );
  await aceitarHomologacao(ctx, nina, chamadoId, { nota: 4, comentario: "Ficou ótimo." });

  const [salvo] = await ctx.db
    .select({ nota: chamados.notaDaAvaliacao, comentario: chamados.comentarioDaAvaliacao })
    .from(chamados)
    .where(eq(chamados.id, chamadoId));
  expect(salvo).toEqual({ nota: 4, comentario: "Ficou ótimo." });
  expect((await obterChamado(ctx, nina, chamadoId)).linhaDoTempo.at(-1)).toMatchObject({
    statusNovo: "concluido",
    detalhe: "Avaliação: 4 de 5. Ficou ótimo.",
  });
});

test("a reabertura apaga a avaliação do aceite anterior", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { chamadoId, itemId } = await chamadoEmHomologacao(nina, projeto.id);
  await aceitarHomologacao(ctx, nina, chamadoId, { nota: 2 });

  await reabrirChamado(ctx, admin, chamadoId, { itemId });

  const [salvo] = await ctx.db
    .select({ nota: chamados.notaDaAvaliacao })
    .from(chamados)
    .where(eq(chamados.id, chamadoId));
  expect(salvo.nota).toBeNull();
});
