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
    // texto que não é número vira NaN, que o caso de uso recusa
    pontos: pontos === "" ? null : Number(pontos),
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
  const movimento = texto(formulario, "movimento");
  if (movimento !== "cima" && movimento !== "baixo" && movimento !== "topo") {
    return { erro: "Movimento inválido." };
  }
  const estado = await executar(() =>
    moverItemNoBacklog(contexto(), ator, texto(formulario, "itemId"), movimento satisfies Movimento),
  );
  revalidatePath("/", "layout");
  return estado;
}
