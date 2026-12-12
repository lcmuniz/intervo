import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import {
  listarAlteracoesDoChamado,
  listarAlteracoesDoItem,
} from "./alteracoes";
import { abrirChamado, editarChamado } from "./chamados";
import { comentar, editarComentario, listarComentarios } from "./comentarios";
import { AcessoNegado } from "./contexto";
import { criarItem, editarItem } from "./itens";
import { criarProjeto, vincularUsuario } from "./projetos";
import { criarSprint, moverItemParaSprint } from "./sprints";
import { aceitarChamado } from "./triagem";

const { ctx, enviados, avancarHoras } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(
  ctx,
  enviados,
);

async function projetoCom(...pessoas: Usuario[]) {
  const admin = await administrador();
  const projeto = await criarProjeto(ctx, admin, {
    nome: "Portal",
    descricao: "",
  });
  for (const pessoa of pessoas) {
    await vincularUsuario(ctx, admin, {
      usuarioId: pessoa.id,
      projetoId: projeto.id,
    });
  }
  return projeto;
}

const conteudo = {
  titulo: "Erro ao emitir guia",
  descricao: "Tela em branco.",
  urgencia: "alta",
} as const;

async function chamadoDe(solicitante: Usuario, projetoId: string) {
  const { id } = await abrirChamado(ctx, solicitante, {
    projetoId,
    ...conteudo,
    tipo: "problema",
  });
  return id;
}

const resumo = (
  lista: {
    campo: string;
    valorAnterior: string | null;
    valorNovo: string | null;
    autor: string;
  }[],
) =>
  lista.map(({ campo, valorAnterior, valorNovo, autor }) => ({
    campo,
    valorAnterior,
    valorNovo,
    autor,
  }));

test("editar o Chamado grava uma alteração por campo mudado, com autor e valores", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);

  avancarHoras(1);
  await editarChamado(ctx, nina, chamadoId, {
    ...conteudo,
    titulo: "Guia não emite",
    urgencia: "media",
  });

  const lista = await listarAlteracoesDoChamado(ctx, davi, chamadoId);
  expect(resumo(lista)).toEqual([
    {
      campo: "titulo",
      valorAnterior: "Erro ao emitir guia",
      valorNovo: "Guia não emite",
      autor: "Nina",
    },
    {
      campo: "urgencia",
      valorAnterior: "alta",
      valorNovo: "media",
      autor: "Nina",
    },
  ]);
  expect(lista[0].em).toEqual(ctx.agora());
});

test("salvar sem mudar nada não grava alteração", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);

  await editarChamado(ctx, nina, chamadoId, conteudo);
  await comentar(ctx, nina, chamadoId, { texto: "Urgente." });
  const [{ id: comentarioId }] = await listarComentarios(ctx, nina, chamadoId);
  await editarComentario(ctx, nina, comentarioId, { texto: "Urgente." });

  expect(await listarAlteracoesDoChamado(ctx, davi, chamadoId)).toEqual([]);
  expect(
    (await listarComentarios(ctx, nina, chamadoId))[0].editadoEm,
  ).toBeNull();
});

test("o texto anterior de um comentário editado fica nas alterações do Chamado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);
  await comentar(ctx, nina, chamadoId, { texto: "Acontece desde ontem." });
  const [{ id: comentarioId }] = await listarComentarios(ctx, nina, chamadoId);

  await editarComentario(ctx, nina, comentarioId, {
    texto: "Acontece desde segunda.",
  });

  expect(await listarAlteracoesDoChamado(ctx, davi, chamadoId)).toMatchObject([
    {
      campo: "comentario",
      comentarioId,
      valorAnterior: "Acontece desde ontem.",
      valorNovo: "Acontece desde segunda.",
      autor: "Nina",
    },
  ]);
});

test("editar o Item e trocar de Sprint gravam os valores legíveis", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom(nina, davi);
  const chamadoId = await chamadoDe(nina, projeto.id);
  await aceitarChamado(ctx, await administrador(), chamadoId);
  const { id: itemId } = await criarItem(ctx, davi, {
    projetoId: projeto.id,
    titulo: "Corrigir emissão",
    descricao: "",
    tipo: "defeito",
  });
  const sprint = await criarSprint(ctx, davi, {
    projetoId: projeto.id,
    inicio: "2026-02-02",
    fim: "2026-02-13",
  });

  await editarItem(ctx, davi, itemId, {
    titulo: "Corrigir emissão",
    descricao: "",
    tipo: "defeito",
    pontos: 3,
    responsavelId: davi.id,
    chamadoId,
  });
  await moverItemParaSprint(ctx, davi, itemId, sprint.id);

  expect(resumo(await listarAlteracoesDoItem(ctx, davi, itemId))).toEqual([
    {
      campo: "responsavel",
      valorAnterior: null,
      valorNovo: "Davi",
      autor: "Davi",
    },
    { campo: "pontos", valorAnterior: null, valorNovo: "3", autor: "Davi" },
    {
      campo: "chamado",
      valorAnterior: null,
      valorNovo: "#1 Erro ao emitir guia",
      autor: "Davi",
    },
    {
      campo: "sprint",
      valorAnterior: null,
      valorNovo: "Sprint #1",
      autor: "Davi",
    },
  ]);
});

test("o Usuário de negócio não vê alterações", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom(nina);
  const chamadoId = await chamadoDe(nina, projeto.id);

  await expect(listarAlteracoesDoChamado(ctx, nina, chamadoId)).rejects.toThrow(
    AcessoNegado,
  );
});
