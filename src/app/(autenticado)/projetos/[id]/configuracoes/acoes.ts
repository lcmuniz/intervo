"use server";

import { revalidatePath } from "next/cache";
import { configurarLimitesDeParado } from "@/casos-de-uso/parados";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

export async function acaoConfigurarLimitesDeParado(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      configurarLimitesDeParado(contexto(), ator, texto(formulario, "projetoId"), {
        entrada: Number(texto(formulario, "entrada")),
        homologacao: Number(texto(formulario, "homologacao")),
      }),
    "Limites de Chamado parado salvos.",
  );
  revalidatePath("/", "layout");
  return estado;
}
