"use server";

import { revalidatePath } from "next/cache";
import { responderPeloAcompanhamento } from "@/casos-de-uso/chamado-externo";
import { arquivos, type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";

/** O código do link é a única credencial do Solicitante externo. */
export async function acaoResponder(_: EstadoDaAcao, formulario: FormData) {
  const codigo = texto(formulario, "codigo");
  const anexos = await arquivos(formulario, "anexos");
  const estado = await executar(
    () =>
      responderPeloAcompanhamento(contexto(), codigo, { texto: texto(formulario, "texto"), anexos }),
    "Mensagem enviada.",
  );
  revalidatePath(`/acompanhar/${codigo}`);
  return estado;
}
