import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { notificacoes, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { abrirChamado } from "./chamados";
import { marcarTodasComoLidas } from "./notificacoes";
import { definirResumoDiario, enviarResumosDiarios, obterResumoDiario } from "./resumo-diario";
import { desativarUsuario } from "./usuarios";

const { ctx, enviados, avancarHoras, derrubarCorreio } = contextoDeTeste();
const { administrador, gerente, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

/** Abre um Chamado: o Gerente vinculado recebe a notificação de Triagem. */
async function abrir(solicitante: Usuario, projetoId: string, titulo: string) {
  await abrirChamado(ctx, solicitante, { projetoId, titulo, descricao: "Detalhes.", tipo: "funcionalidade", urgencia: "baixa" });
  avancarHoras(1);
}

async function montar() {
  const gil = await gerente("Gil");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, nina);
  // o Administrador também recebe a notificação de Triagem; fora do caminho, o teste olha só o Gerente
  await definirResumoDiario(ctx, await administrador(), false);
  enviados.length = 0;
  return { gil, nina, projeto };
}

test("o Time recebe as notificações não lidas; rodar de novo não repete nada", async () => {
  const { gil, nina, projeto } = await montar();
  await abrir(nina, projeto.id, "Relatório mensal");
  await abrir(nina, projeto.id, "Exportar PDF");

  expect(await enviarResumosDiarios(ctx)).toBe(1);
  expect(enviados).toHaveLength(1);
  expect(enviados[0]).toMatchObject({ para: gil.email, assunto: "Intervo: 2 notificações não lidas" });
  expect(enviados[0].texto).toContain(`[Portal] Novo Chamado #1 aguardando Triagem: https://intervo.teste/projetos/${projeto.id}/chamados/`);

  expect(await enviarResumosDiarios(ctx)).toBe(0);

  await abrir(nina, projeto.id, "Filtro por data");
  expect(await enviarResumosDiarios(ctx)).toBe(1);
  expect(enviados.at(-1)!.assunto).toBe("Intervo: 1 notificação não lida");
  expect(enviados.at(-1)!.texto).toContain("#3");
  expect(enviados.at(-1)!.texto).not.toContain("#1 ");
});

test("sem notificação não lida nova, ninguém recebe", async () => {
  const { gil, nina, projeto } = await montar();
  await abrir(nina, projeto.id, "Relatório mensal");
  await marcarTodasComoLidas(ctx, gil);

  expect(await enviarResumosDiarios(ctx)).toBe(0);
  expect(enviados).toHaveLength(0);
});

test("quem desligou o resumo e quem está inativo não recebem", async () => {
  const admin = await administrador();
  const { gil, nina, projeto } = await montar();
  expect(await obterResumoDiario(ctx, gil)).toBe(true);
  await definirResumoDiario(ctx, gil, false);
  expect(await obterResumoDiario(ctx, gil)).toBe(false);
  await abrir(nina, projeto.id, "Relatório mensal");
  expect(await enviarResumosDiarios(ctx)).toBe(0);

  await definirResumoDiario(ctx, gil, true);
  await desativarUsuario(ctx, admin, gil.id);
  expect(await enviarResumosDiarios(ctx)).toBe(0);
  expect(enviados.filter((m) => m.para === gil.email)).toHaveLength(0);
});

test("duas execuções simultâneas do cron mandam um e-mail só", async () => {
  const { nina, projeto } = await montar();
  await abrir(nina, projeto.id, "Relatório mensal");

  const resultados = await Promise.all([enviarResumosDiarios(ctx), enviarResumosDiarios(ctx)]);
  expect(resultados.sort()).toEqual([0, 1]);
  expect(enviados).toHaveLength(1);
});

test("se o envio falha, a próxima rodada tenta de novo as mesmas notificações", async () => {
  const { nina, projeto } = await montar();
  await abrir(nina, projeto.id, "Relatório mensal");
  derrubarCorreio();

  expect(await enviarResumosDiarios(ctx)).toBe(0);
  const marcos = await ctx.db.select({ ate: usuarios.ultimoResumoAte }).from(usuarios);
  expect(marcos.every((m) => m.ate === null)).toBe(true);
});

test("Usuário de negócio não recebe, mesmo com notificação não lida", async () => {
  const { gil, nina, projeto } = await montar();
  await ctx.db.insert(notificacoes).values({
    usuarioId: nina.id,
    projetoId: projeto.id,
    autorId: gil.id,
    tipo: "mencao",
    titulo: "Gil mencionou você",
    link: `/projetos/${projeto.id}`,
    criadoEm: ctx.agora(),
  });

  expect(await enviarResumosDiarios(ctx)).toBe(0);
});
