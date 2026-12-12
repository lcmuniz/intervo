"use server";

import { revalidatePath } from "next/cache";
import { mudarStatusDoItem } from "@/casos-de-uso/quadro";
import {
  configurarSprints,
  criarSprint,
  editarDatasDaSprint,
  encerrarSprint,
  iniciarSprint,
  moverItemParaSprint,
} from "@/casos-de-uso/sprints";
import type { StatusDoItem } from "@/db/esquema";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

export async function acaoCriarSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const inicio = texto(formulario, "inicio");
  const fim = texto(formulario, "fim");
  const estado = await executar(
    () =>
      criarSprint(contexto(), ator, {
        projetoId: texto(formulario, "projetoId"),
        inicio: inicio || undefined,
        fim: fim || undefined,
      }),
    "Sprint criada.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoEditarDatasDaSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      editarDatasDaSprint(contexto(), ator, texto(formulario, "sprintId"), {
        inicio: texto(formulario, "inicio"),
        fim: texto(formulario, "fim"),
      }),
    "Datas da Sprint atualizadas.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoConfigurarSprints(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const duracaoEmSemanas = Number(texto(formulario, "duracaoEmSemanas"));
  const diaDeInicio = Number(texto(formulario, "diaDeInicio"));
  const estado = await executar(
    () =>
      configurarSprints(contexto(), ator, texto(formulario, "projetoId"), {
        duracaoEmSemanas,
        diaDeInicio,
      }),
    "Configurações de Sprint salvas.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoIniciarSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    iniciarSprint(contexto(), ator, texto(formulario, "sprintId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoEncerrarSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    encerrarSprint(contexto(), ator, texto(formulario, "sprintId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

/** `sprintId` vazio devolve o Item ao Backlog. */
export async function acaoMoverParaSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    moverItemParaSprint(
      contexto(),
      ator,
      texto(formulario, "itemId"),
      texto(formulario, "sprintId") || null,
    ),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoMudarStatusDoItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    mudarStatusDoItem(
      contexto(),
      ator,
      texto(formulario, "itemId"),
      // quem valida o valor é o caso de uso
      texto(formulario, "status") as StatusDoItem,
    ),
  );
  revalidatePath("/", "layout");
  return estado;
}
