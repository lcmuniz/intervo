"use server";

import { revalidatePath } from "next/cache";
import { desligarIntegracaoGit, gerarSegredoDoWebhook } from "@/casos-de-uso/integracao-git";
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

export async function acaoGerarSegredoDoWebhook(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => gerarSegredoDoWebhook(contexto(), ator, texto(formulario, "projetoId")),
    "Segredo gerado. Atualize-o no provedor de Git.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoDesligarIntegracaoGit(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => desligarIntegracaoGit(contexto(), ator, texto(formulario, "projetoId")),
    "Integração com Git desligada.",
  );
  revalidatePath("/", "layout");
  return estado;
}
