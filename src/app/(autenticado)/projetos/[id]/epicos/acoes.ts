"use server";

import { revalidatePath } from "next/cache";
import { criarEpico, editarEpico, encerrarEpico } from "@/casos-de-uso/epicos";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

const dadosDo = (formulario: FormData) => ({
  titulo: texto(formulario, "titulo"),
  descricao: texto(formulario, "descricao"),
});

export async function acaoCriarEpico(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => criarEpico(contexto(), ator, { projetoId: texto(formulario, "projetoId"), ...dadosDo(formulario) }),
    "Épico criado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoEditarEpico(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => editarEpico(contexto(), ator, texto(formulario, "epicoId"), dadosDo(formulario)),
    "Épico salvo.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoEncerrarEpico(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const encerrar = texto(formulario, "encerrar") === "sim";
  const estado = await executar(() =>
    encerrarEpico(contexto(), ator, texto(formulario, "epicoId"), encerrar),
  );
  revalidatePath("/", "layout");
  return estado;
}
