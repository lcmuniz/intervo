"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  arquivarProjeto,
  criarProjeto,
  desarquivarProjeto,
  editarProjeto,
  desvincularUsuario,
  vincularUsuario,
} from "@/casos-de-uso/projetos";
import { redefinirDuasEtapas } from "@/casos-de-uso/duas-etapas";
import {
  convidarUsuario,
  desativarUsuario,
  editarUsuario,
  reativarUsuario,
} from "@/casos-de-uso/usuarios";
import { papel, type Papel } from "@/db/esquema";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

export async function acaoCriarProjeto(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  let id = "";
  const estado = await executar(async () => {
    ({ id } = await criarProjeto(contexto(), ator, {
      nome: texto(formulario, "nome"),
      descricao: texto(formulario, "descricao"),
      publico: texto(formulario, "publico") === "sim",
    }));
  });
  if (estado.erro) return estado;
  redirect(`/projetos/${id}`);
}

export async function acaoArquivarProjeto(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    arquivarProjeto(contexto(), ator, texto(formulario, "projetoId")),
  );
  if (estado.erro) return estado;
  redirect("/");
}

export async function acaoEditarProjeto(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const projetoId = texto(formulario, "projetoId");
  const estado = await executar(
    () =>
      editarProjeto(contexto(), ator, projetoId, {
        nome: texto(formulario, "nome"),
        descricao: texto(formulario, "descricao"),
        publico: texto(formulario, "publico") === "sim",
      }),
    "Projeto salvo.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoDesarquivarProjeto(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => desarquivarProjeto(contexto(), ator, texto(formulario, "projetoId")),
    "Projeto desarquivado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

const vinculoDo = (formulario: FormData) => ({
  usuarioId: texto(formulario, "usuarioId"),
  projetoId: texto(formulario, "projetoId"),
});

export async function acaoVincular(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const vinculo = vinculoDo(formulario);
  if (!vinculo.usuarioId) return { erro: "Escolha um usuário." };
  const estado = await executar(
    () => vincularUsuario(contexto(), ator, vinculo),
    "Pessoa vinculada.",
  );
  revalidatePath(`/projetos/${vinculo.projetoId}`, "layout");
  return estado;
}

export async function acaoDesvincular(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const vinculo = vinculoDo(formulario);
  const estado = await executar(() => desvincularUsuario(contexto(), ator, vinculo));
  revalidatePath(`/projetos/${vinculo.projetoId}`, "layout");
  return estado;
}

function cadastroDoFormulario(formulario: FormData) {
  const papelEscolhido = texto(formulario, "papel");
  if (!papel.enumValues.includes(papelEscolhido as Papel)) return null;
  return {
    email: texto(formulario, "email"),
    username: texto(formulario, "username") || undefined,
    nome: texto(formulario, "nome"),
    papel: papelEscolhido as Papel,
  };
}

export async function acaoConvidar(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const cadastro = cadastroDoFormulario(formulario);
  if (!cadastro) return { erro: "Escolha um papel." };
  const estado = await executar(
    () => convidarUsuario(contexto(), ator, cadastro),
    `Convite enviado para ${cadastro.email}.`,
  );
  revalidatePath("/usuarios");
  return estado;
}

export async function acaoDesativar(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    desativarUsuario(contexto(), ator, texto(formulario, "usuarioId")),
  );
  revalidatePath("/usuarios");
  return estado;
}

export async function acaoEditarUsuario(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const cadastro = cadastroDoFormulario(formulario);
  if (!cadastro) return { erro: "Escolha um papel." };
  const estado = await executar(
    () => editarUsuario(contexto(), ator, texto(formulario, "usuarioId"), cadastro),
    "Dados salvos.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoRedefinirDuasEtapas(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => redefinirDuasEtapas(contexto(), ator, texto(formulario, "usuarioId")),
    "Verificação redefinida. A pessoa foi avisada por e-mail.",
  );
  revalidatePath("/usuarios");
  return estado;
}

export async function acaoReativar(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    reativarUsuario(contexto(), ator, texto(formulario, "usuarioId")),
  );
  revalidatePath("/usuarios");
  return estado;
}
