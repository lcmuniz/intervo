import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { configurarAutomacao, listarAutomacoes, rodarAutomacoes } from "./automacoes";
import { obterChamado } from "./chamados";
import { AcessoNegado, ErroDeNegocio } from "./contexto";
import { reprovarHomologacao } from "./homologacao";
import { listarBacklog } from "./itens";
import { arquivarProjeto } from "./projetos";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, listarSprints, moverItemParaSprint } from "./sprints";

const { ctx, enviados, avancarDias, avancarHoras } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

/** Projeto com Nina (Solicitante), Otto (negócio), Gil (Gerente) e um Chamado de Nina Em homologação. */
async function montar(ligar = true, dias = 3) {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const otto = await usuarioDeNegocio("Otto");
  const gil = await gerente("Gil");
  const projeto = await projetoCom("Portal", nina, otto, gil);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const itemId = await item(projeto.id, "Corrigir tela", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, itemId, "concluido");
  if (ligar) await configurarAutomacao(ctx, gil, projeto.id, "lembrar_homologacao", { ligada: true, parametros: { dias } });
  enviados.length = 0;
  return { admin, nina, otto, gil, projeto, chamadoId };
}

const lembretes = () => enviados.filter((mensagem) => mensagem.assunto.includes("aguarda homologação"));

const eventosDeLembrete = async (ator: Usuario, chamadoId: string) =>
  (await obterChamado(ctx, ator, chamadoId)).linhaDoTempo.filter((evento) => evento.tipo === "lembrete_de_homologacao");

test("o catálogo vem desligado com os padrões, e só o gestor vinculado configura", async () => {
  const { projeto, gil } = await montar(false);
  const davi = await desenvolvedor("Davi");
  expect(await listarAutomacoes(ctx, gil, projeto.id)).toMatchObject([
    { chave: "lembrar_homologacao", nome: "Lembrar homologação", ligada: false, valores: { dias: 3 } },
  ]);
  const ligar = { ligada: true, parametros: { dias: 5 } };
  await expect(configurarAutomacao(ctx, davi, projeto.id, "lembrar_homologacao", ligar)).rejects.toThrow(AcessoNegado);
  await expect(configurarAutomacao(ctx, await gerente("Gabi"), projeto.id, "lembrar_homologacao", ligar)).rejects.toThrow(
    AcessoNegado,
  );
  await expect(configurarAutomacao(ctx, gil, projeto.id, "outra", ligar)).rejects.toThrow("Automação desconhecida.");
  for (const dias of [0, 31, 2.5, Number.NaN]) {
    await expect(
      configurarAutomacao(ctx, gil, projeto.id, "lembrar_homologacao", { ligada: true, parametros: { dias } }),
    ).rejects.toThrow(ErroDeNegocio);
  }
  await configurarAutomacao(ctx, gil, projeto.id, "lembrar_homologacao", ligar);
  await configurarAutomacao(ctx, gil, projeto.id, "lembrar_homologacao", { ligada: false, parametros: { dias: 7 } });
  expect(await listarAutomacoes(ctx, gil, projeto.id)).toMatchObject([{ ligada: false, valores: { dias: 7 } }]);
});

test("depois de N dias Em homologação, o negócio do Projeto recebe um lembrete, uma vez", async () => {
  const { nina, chamadoId, projeto } = await montar();
  avancarDias(2);
  avancarHoras(23);
  expect(await rodarAutomacoes(ctx)).toEqual({ lembretesDeHomologacao: 0 });
  avancarHoras(1);
  expect(await rodarAutomacoes(ctx)).toEqual({ lembretesDeHomologacao: 1 });
  expect(lembretes().map((mensagem) => mensagem.para).sort()).toEqual(["nina@exemplo.com", "otto@exemplo.com"].sort());
  const [mensagem] = lembretes();
  expect(mensagem.assunto).toBe("Chamado #1 aguarda homologação há 3 dias");
  expect(mensagem.texto).toContain(`https://intervo.teste/projetos/${projeto.id}/chamados/${chamadoId}`);
  expect(await eventosDeLembrete(nina, chamadoId)).toMatchObject([{ autor: "Automação" }]);

  avancarDias(5);
  await Promise.all([rodarAutomacoes(ctx), rodarAutomacoes(ctx)]);
  expect(lembretes()).toHaveLength(2);
  expect(await eventosDeLembrete(nina, chamadoId)).toHaveLength(1);
});

test("execuções simultâneas não dobram o lembrete", async () => {
  const { nina, chamadoId } = await montar();
  avancarDias(3);
  const resultados = await Promise.all([rodarAutomacoes(ctx), rodarAutomacoes(ctx)]);
  expect(resultados.map((r) => r.lembretesDeHomologacao).sort()).toEqual([0, 1]);
  expect(lembretes()).toHaveLength(2);
  expect(await eventosDeLembrete(nina, chamadoId)).toHaveLength(1);
});

test("reprovado e de volta à homologação, ganha novo lembrete", async () => {
  const { admin, nina, chamadoId, projeto } = await montar();
  avancarDias(3);
  await rodarAutomacoes(ctx);
  await reprovarHomologacao(ctx, nina, chamadoId, { motivo: "Faltou o total." });
  const [defeito] = await listarBacklog(ctx, admin, projeto.id);
  const [sprint] = await listarSprints(ctx, admin, projeto.id);
  await moverItemParaSprint(ctx, admin, defeito.id, sprint.id);
  await mudarStatusDoItem(ctx, admin, defeito.id, "concluido");
  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_homologacao");
  avancarDias(2);
  expect(await rodarAutomacoes(ctx)).toEqual({ lembretesDeHomologacao: 0 });
  avancarDias(1);
  expect(await rodarAutomacoes(ctx)).toEqual({ lembretesDeHomologacao: 1 });
  expect(await eventosDeLembrete(nina, chamadoId)).toHaveLength(2);
});

test("regra desligada ou Projeto arquivado não lembra", async () => {
  const { admin, gil, projeto } = await montar();
  await configurarAutomacao(ctx, gil, projeto.id, "lembrar_homologacao", { ligada: false, parametros: { dias: 3 } });
  avancarDias(10);
  expect(await rodarAutomacoes(ctx)).toEqual({ lembretesDeHomologacao: 0 });
  await configurarAutomacao(ctx, gil, projeto.id, "lembrar_homologacao", { ligada: true, parametros: { dias: 3 } });
  await arquivarProjeto(ctx, admin, projeto.id);
  expect(await rodarAutomacoes(ctx)).toEqual({ lembretesDeHomologacao: 0 });
  expect(lembretes()).toHaveLength(0);
});
