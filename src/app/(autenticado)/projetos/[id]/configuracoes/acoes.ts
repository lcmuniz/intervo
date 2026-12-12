"use server";

import { revalidatePath } from "next/cache";
import { desligarIntegracaoGit, gerarSegredoDoWebhook } from "@/casos-de-uso/integracao-git";
import { configurarMetasDeAtendimento } from "@/casos-de-uso/metas";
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

export async function acaoConfigurarMetasDeAtendimento(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const horas = (campo: string) => Number(texto(formulario, campo));
  const estado = await executar(
    () =>
      configurarMetasDeAtendimento(contexto(), ator, texto(formulario, "projetoId"), {
        alta: { resposta: horas("resposta-alta"), entrega: horas("entrega-alta") },
        media: { resposta: horas("resposta-media"), entrega: horas("entrega-media") },
        baixa: { resposta: horas("resposta-baixa"), entrega: horas("entrega-baixa") },
      }),
    "Metas de atendimento salvas.",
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
