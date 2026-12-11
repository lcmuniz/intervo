"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  cancelarItem,
  criarItem,
  editarItem,
  type Movimento,
  moverItemNoBacklog,
} from "@/casos-de-uso/itens";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "@/casos-de-uso/sprints";
import type { TipoDeItem } from "@/db/esquema";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

// Os valores vêm crus do formulário; quem os valida é o caso de uso.
function dadosDo(formulario: FormData) {
  const pontos = texto(formulario, "pontos").trim();
  return {
    titulo: texto(formulario, "titulo"),
    descricao: texto(formulario, "descricao"),
    tipo: texto(formulario, "tipo") as TipoDeItem,
    responsavelId: texto(formulario, "responsavelId"),
    // só dígitos: Number() aceitaria "1e2" e "0x10". O resto vira NaN, que o caso de uso recusa
    pontos: pontos === "" ? null : /^\d+$/.test(pontos) ? Number(pontos) : NaN,
    chamadoId: texto(formulario, "chamadoId"),
  };
}

export async function acaoCriarItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const projetoId = texto(formulario, "projetoId");
  const estado = await executar(() =>
    criarItem(contexto(), ator, { projetoId, ...dadosDo(formulario) }),
  );
  if (estado.erro) return estado;
  revalidatePath("/", "layout");
  redirect(texto(formulario, "voltarPara") === "chamado"
    ? `/projetos/${projetoId}/chamados/${texto(formulario, "chamadoId")}`
    : `/projetos/${projetoId}/backlog`);
}

export async function acaoEditarItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => editarItem(contexto(), ator, texto(formulario, "itemId"), dadosDo(formulario)),
    "Item salvo.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoCancelarItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    cancelarItem(contexto(), ator, texto(formulario, "itemId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoMoverItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    moverItemNoBacklog(
      contexto(),
      ator,
      texto(formulario, "itemId"),
      texto(formulario, "movimento") as Movimento,
    ),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoCriarSprint(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      criarSprint(contexto(), ator, {
        projetoId: texto(formulario, "projetoId"),
        nome: texto(formulario, "nome"),
        inicio: texto(formulario, "inicio"),
        fim: texto(formulario, "fim"),
      }),
    "Sprint criada.",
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
