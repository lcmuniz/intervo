"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { abrirChamado, editarChamado } from "@/casos-de-uso/chamados";
import { comentar } from "@/casos-de-uso/comentarios";
import { aceitarChamado, recusarChamado } from "@/casos-de-uso/triagem";
import type { TipoDeChamado, Urgencia } from "@/db/esquema";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

// Os valores vêm crus do formulário; quem valida tipo e Urgência é o caso de uso.
const conteudoDo = (formulario: FormData) => ({
  titulo: texto(formulario, "titulo"),
  descricao: texto(formulario, "descricao"),
  urgencia: texto(formulario, "urgencia") as Urgencia,
});

export async function acaoAbrirChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const projetoId = texto(formulario, "projetoId");
  let id = "";
  const estado = await executar(async () => {
    ({ id } = await abrirChamado(contexto(), ator, {
      projetoId,
      tipo: texto(formulario, "tipo") as TipoDeChamado,
      ...conteudoDo(formulario),
    }));
  });
  if (estado.erro) return estado;
  redirect(`/projetos/${projetoId}/chamados/${id}`);
}

export async function acaoEditarChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const chamadoId = texto(formulario, "chamadoId");
  const estado = await executar(() =>
    editarChamado(contexto(), ator, chamadoId, conteudoDo(formulario)),
  );
  if (estado.erro) return estado;
  redirect(`/projetos/${texto(formulario, "projetoId")}/chamados/${chamadoId}`);
}

export async function acaoAceitarChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    aceitarChamado(contexto(), ator, texto(formulario, "chamadoId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoRecusarChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    recusarChamado(contexto(), ator, texto(formulario, "chamadoId"), {
      motivo: texto(formulario, "motivo"),
      duplicadoDeId: texto(formulario, "duplicadoDeId"),
    }),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoComentar(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      comentar(contexto(), ator, texto(formulario, "chamadoId"), {
        texto: texto(formulario, "texto"),
        // caixa desmarcada não vem no formulário: o padrão é público
        interno: formulario.get("interno") === "sim",
      }),
    "Comentário publicado.",
  );
  revalidatePath("/", "layout");
  return estado;
}
