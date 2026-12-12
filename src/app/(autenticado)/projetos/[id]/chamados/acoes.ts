"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelarChamado } from "@/casos-de-uso/cancelamento";
import { repassarChamado } from "@/casos-de-uso/chamado-externo";
import { abrirChamado, editarChamado } from "@/casos-de-uso/chamados";
import { comentar, editarComentario } from "@/casos-de-uso/comentarios";
import { aceitarHomologacao, reprovarHomologacao } from "@/casos-de-uso/homologacao";
import { mesclarChamado } from "@/casos-de-uso/mesclagem";
import { reabrirChamado } from "@/casos-de-uso/reabertura";
import { aceitarChamado, recusarChamado } from "@/casos-de-uso/triagem";
import type { TipoDeChamado, TipoDeItem, Urgencia } from "@/db/esquema";
import { arquivos, type EstadoDaAcao, executar, texto } from "@/servidor/acao";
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
  const anexos = await arquivos(formulario, "anexos");
  const estado = await executar(async () => {
    ({ id } = await abrirChamado(contexto(), ator, {
      projetoId,
      tipo: texto(formulario, "tipo") as TipoDeChamado,
      ...conteudoDo(formulario),
      anexos,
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

export async function acaoRepassarChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    repassarChamado(contexto(), ator, texto(formulario, "chamadoId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoAceitarHomologacao(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    aceitarHomologacao(contexto(), ator, texto(formulario, "chamadoId"), {
      nota: texto(formulario, "nota") ? Number(texto(formulario, "nota")) : null,
      comentario: texto(formulario, "comentario"),
    }),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoReprovarHomologacao(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    reprovarHomologacao(contexto(), ator, texto(formulario, "chamadoId"), {
      motivo: texto(formulario, "motivo"),
    }),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoCancelarChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    cancelarChamado(contexto(), ator, texto(formulario, "chamadoId"), {
      motivo: texto(formulario, "motivo"),
    }),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoMesclarChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => mesclarChamado(contexto(), ator, texto(formulario, "chamadoId"), texto(formulario, "originalId")),
    "Chamado mesclado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoComentar(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const anexos = await arquivos(formulario, "anexos");
  const estado = await executar(
    () =>
      comentar(contexto(), ator, texto(formulario, "chamadoId"), {
        texto: texto(formulario, "texto"),
        // caixa desmarcada não vem no formulário: o padrão é público
        interno: formulario.get("interno") === "sim",
        paraOSolicitante: formulario.get("paraOSolicitante") === "sim",
        anexos,
      }),
    "Comentário publicado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoEditarComentario(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      editarComentario(contexto(), ator, texto(formulario, "comentarioId"), {
        texto: texto(formulario, "texto"),
      }),
    "Comentário salvo.",
  );
  revalidatePath("/", "layout");
  return estado;
}

/** `modo` diz como o Chamado Concluído volta a ter trabalho: "item" reabre um existente, "novo" cria um. Recusado não precisa de nenhum. */
export async function acaoReabrirChamado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const modo = texto(formulario, "modo");
  const estado = await executar(() =>
    reabrirChamado(contexto(), ator, texto(formulario, "chamadoId"), {
      itemId: modo === "item" ? texto(formulario, "itemId") : undefined,
      novoItem:
        modo === "novo"
          ? {
              titulo: texto(formulario, "titulo"),
              descricao: "",
              // quem valida o valor é o caso de uso
              tipo: texto(formulario, "tipo") as TipoDeItem,
            }
          : undefined,
    }),
  );
  revalidatePath("/", "layout");
  return estado;
}
