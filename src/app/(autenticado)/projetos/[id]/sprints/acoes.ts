"use server";

import { revalidatePath } from "next/cache";
import { textoDoBloqueio } from "@/casos-de-uso/bloqueios";
import { mudarStatusDoItem } from "@/casos-de-uso/quadro";
import {
  cancelarSprint,
  configurarSprints,
  criarSprint,
  editarDatasDaSprint,
  encerrarSprint,
  iniciarSprint,
  moverItemParaSprint,
  renomearSprint,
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

export async function acaoCancelarSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => cancelarSprint(contexto(), ator, texto(formulario, "sprintId")),
    "Sprint cancelada. Os Itens voltaram ao Backlog.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoRenomearSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      renomearSprint(contexto(), ator, texto(formulario, "sprintId"), {
        nome: texto(formulario, "nome"),
      }),
    "Sprint renomeada.",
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
  let aviso: string | undefined;
  const estado = await executar(async () => {
    const { bloqueadoPor } = await mudarStatusDoItem(
      contexto(),
      ator,
      texto(formulario, "itemId"),
      // quem valida o valor é o caso de uso
      texto(formulario, "status") as StatusDoItem,
    );
    // mover é permitido; o aviso lembra que o trabalho ainda depende de outro Item
    if (bloqueadoPor.length) aviso = `Movido. Atenção: ${textoDoBloqueio(bloqueadoPor).toLowerCase()}.`;
  });
  revalidatePath("/", "layout");
  return aviso && !estado.erro ? { ok: aviso } : estado;
}
