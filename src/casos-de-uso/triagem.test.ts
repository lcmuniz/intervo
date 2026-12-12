import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, editarChamado, listarChamados, obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { arquivarProjeto, criarProjeto, vincularUsuario } from "./projetos";
import { aceitarChamado, listarChamadosAguardandoTriagem, recusarChamado } from "./triagem";

const { ctx, enviados, avancarHoras } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);

async function projetoCom(nome: string, ...pessoas: Usuario[]) {
  const admin = await administrador();
  const projeto = await criarProjeto(ctx, admin, { nome, descricao: "" });
  for (const pessoa of pessoas) {
    await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: projeto.id });
  }
  return projeto;
}

const abrir = (solicitante: Usuario, projetoId: string, titulo = "Erro ao emitir guia") =>
  abrirChamado(ctx, solicitante, {
    projetoId,
    titulo,
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });

test("aceitar leva o Chamado de Aberto a Em análise", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);

  await aceitarChamado(ctx, admin, id);

  expect(await obterChamado(ctx, nina, id)).toMatchObject({ status: "em_analise", recusa: null });
});

test("recusar exige motivo, que o negócio vê no Chamado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);

  await expect(recusarChamado(ctx, admin, id, { motivo: "   " })).rejects.toThrow(
    "Informe o motivo da Recusa.",
  );
  expect(await obterChamado(ctx, nina, id)).toMatchObject({ status: "aberto" });

  await recusarChamado(ctx, admin, id, { motivo: "Fora do escopo do Projeto." });

  expect(await obterChamado(ctx, nina, id)).toMatchObject({
    status: "recusado",
    recusa: { motivo: "Fora do escopo do Projeto.", duplicadoDe: null },
  });
});

test("a Recusa de um duplicado aponta para o Chamado original", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const original = await abrir(nina, projeto.id, "Guia não emite");
  const duplicado = await abrir(nina, projeto.id, "Guia quebrada");

  await recusarChamado(ctx, admin, duplicado.id, {
    motivo: "Mesmo problema já relatado.",
    duplicadoDeId: original.id,
  });

  expect((await obterChamado(ctx, nina, duplicado.id)).recusa).toEqual({
    motivo: "Mesmo problema já relatado.",
    duplicadoDe: { id: original.id, numero: 1, titulo: "Guia não emite" },
    mesclado: false,
  });
});

test("o original de um duplicado precisa ser outro Chamado do mesmo Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  const folha = await projetoCom("Folha", nina);
  const chamado = await abrir(nina, portal.id);
  const deOutroProjeto = await abrir(nina, folha.id);
  const recusar = (duplicadoDeId: string) =>
    recusarChamado(ctx, admin, chamado.id, { motivo: "Duplicado.", duplicadoDeId });

  await expect(recusar(deOutroProjeto.id)).rejects.toThrow(
    "O Chamado original precisa ser do mesmo Projeto.",
  );
  await expect(recusar(chamado.id)).rejects.toThrow(
    "Um Chamado não pode ser duplicado dele mesmo.",
  );
  await expect(recusar("x")).rejects.toThrow("Chamado original não encontrado.");
  expect(await obterChamado(ctx, nina, chamado.id)).toMatchObject({ status: "aberto" });
});

test("só é possível fazer Triagem de Chamado Aberto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const aceito = await abrir(nina, projeto.id);
  const recusado = await abrir(nina, projeto.id);
  await aceitarChamado(ctx, admin, aceito.id);
  await recusarChamado(ctx, admin, recusado.id, { motivo: "Não." });

  for (const id of [aceito.id, recusado.id]) {
    await expect(aceitarChamado(ctx, admin, id)).rejects.toThrow(
      "Este Chamado já passou pela Triagem.",
    );
    await expect(recusarChamado(ctx, admin, id, { motivo: "De novo." })).rejects.toThrow(
      "Este Chamado já passou pela Triagem.",
    );
  }
  expect(await obterChamado(ctx, nina, recusado.id)).toMatchObject({
    recusa: { motivo: "Não." },
  });
});

test("só o Administrador faz Triagem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const { id } = await abrir(nina, projeto.id);

  for (const ator of [nina, davi]) {
    await expect(aceitarChamado(ctx, ator, id)).rejects.toThrow(AcessoNegado);
    await expect(recusarChamado(ctx, ator, id, { motivo: "x" })).rejects.toThrow(AcessoNegado);
    await expect(listarChamadosAguardandoTriagem(ctx, ator)).rejects.toThrow(AcessoNegado);
  }
  expect(await obterChamado(ctx, nina, id)).toMatchObject({ status: "aberto" });
});

test("o Chamado informa a quem o vê se ele pode fazer a Triagem", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);

  expect((await obterChamado(ctx, admin, id)).podeTriar).toBe(true);
  expect((await obterChamado(ctx, nina, id)).podeTriar).toBe(false);

  await aceitarChamado(ctx, admin, id);

  expect((await obterChamado(ctx, admin, id)).podeTriar).toBe(false);
});

test("depois da Triagem, o Solicitante não edita mais o Chamado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);
  await aceitarChamado(ctx, admin, id);

  await expect(
    editarChamado(ctx, nina, id, { titulo: "Outro", descricao: "Outra", urgencia: "baixa" }),
  ).rejects.toThrow("Este Chamado já passou pela Triagem e não pode mais ser editado.");
  expect(await obterChamado(ctx, nina, id)).toMatchObject({
    titulo: "Erro ao emitir guia",
    podeEditar: false,
  });
});

test("a fila de Triagem traz os Chamados Abertos de todos os Projetos, do mais antigo ao mais novo", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  const folha = await projetoCom("Folha", nina);
  await abrir(nina, portal.id, "Primeiro");
  avancarHoras(1);
  const jaAceito = await abrir(nina, folha.id, "Já aceito");
  avancarHoras(1);
  await abrir(nina, folha.id, "Terceiro");
  await aceitarChamado(ctx, admin, jaAceito.id);

  expect(await listarChamadosAguardandoTriagem(ctx, admin)).toEqual([
    expect.objectContaining({ titulo: "Primeiro", projeto: "Portal", solicitante: "Nina" }),
    expect.objectContaining({ titulo: "Terceiro", projeto: "Folha", solicitante: "Nina" }),
  ]);
});

test("Chamados de Projeto arquivado saem da fila de Triagem", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  await abrir(nina, portal.id);

  await arquivarProjeto(ctx, admin, portal.id);

  expect(await listarChamadosAguardandoTriagem(ctx, admin)).toEqual([]);
});

test("a Linha do tempo registra cada mudança de status, com autor e data, e o negócio a vê", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);
  avancarHoras(3);
  await recusarChamado(ctx, admin, id, { motivo: "Fora do escopo." });

  expect((await obterChamado(ctx, nina, id)).linhaDoTempo).toEqual([
    {
      em: new Date("2026-01-05T12:00:00Z"),
      autor: "Nina",
      tipo: "status",
      statusAnterior: null,
      statusNovo: "aberto",
      detalhe: null,
      item: null,
    },
    {
      em: new Date("2026-01-05T15:00:00Z"),
      autor: "Ana Admin",
      tipo: "status",
      statusAnterior: "aberto",
      statusNovo: "recusado",
      detalhe: "Fora do escopo.",
      item: null,
    },
  ]);
});

test("o filtro por status encontra Chamados aceitos e recusados", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const aceito = await abrir(nina, projeto.id, "Aceito");
  const recusado = await abrir(nina, projeto.id, "Recusado");
  await aceitarChamado(ctx, admin, aceito.id);
  await recusarChamado(ctx, admin, recusado.id, { motivo: "Não." });

  const titulos = async (status: string) =>
    (await listarChamados(ctx, nina, projeto.id, { status })).map((c) => c.titulo);
  expect(await titulos("em_analise")).toEqual(["Aceito"]);
  expect(await titulos("recusado")).toEqual(["Recusado"]);
});

test("de duas Triagens simultâneas do mesmo Chamado, só uma vale", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);

  const resultados = await Promise.allSettled([
    aceitarChamado(ctx, admin, id),
    recusarChamado(ctx, admin, id, { motivo: "Não." }),
  ]);

  expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect((await obterChamado(ctx, nina, id)).linhaDoTempo).toHaveLength(2);
});

test("Chamado de Projeto arquivado não passa por Triagem", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);
  await arquivarProjeto(ctx, admin, projeto.id);

  await expect(aceitarChamado(ctx, admin, id)).rejects.toThrow("Este Projeto está arquivado.");
  await expect(recusarChamado(ctx, admin, id, { motivo: "x" })).rejects.toThrow(
    "Este Projeto está arquivado.",
  );
  expect((await obterChamado(ctx, admin, id)).podeTriar).toBe(false);
});
