"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adicionarBloqueio, removerBloqueio } from "@/casos-de-uso/bloqueios";
import {
  cancelarItem,
  criarItem,
  editarItem,
  type Movimento,
  moverItemNoBacklog,
} from "@/casos-de-uso/itens";
import { comentarNoItem } from "@/casos-de-uso/comentarios";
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
    epicoId: texto(formulario, "epicoId"),
  };
}

export async function acaoCriarItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const projetoId = texto(formulario, "projetoId");
  const estado = await executar(() =>
    criarItem(contexto(), ator, {
      projetoId,
      ...dadosDo(formulario),
      anexoIds: formulario.getAll("anexoIds").map(String),
    }),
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

export async function acaoComentarNoItem(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => comentarNoItem(contexto(), ator, texto(formulario, "itemId"), { texto: texto(formulario, "texto") }),
    "Comentário publicado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoAdicionarBloqueio(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  // aceita "I-12", "i12" ou "12"; o resto vira NaN, que o caso de uso recusa
  const digitos = texto(formulario, "bloqueador").trim().match(/^(?:i-?)?(\d+)$/i)?.[1];
  const estado = await executar(
    () =>
      adicionarBloqueio(contexto(), ator, texto(formulario, "itemId"), digitos ? Number(digitos) : NaN),
    "Bloqueio registrado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoRemoverBloqueio(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    removerBloqueio(contexto(), ator, texto(formulario, "itemId"), texto(formulario, "bloqueadoPorId")),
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
