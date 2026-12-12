"use server";

import { revalidatePath } from "next/cache";
import { configurarAutomacao } from "@/casos-de-uso/automacoes";
import { desligarIntegracaoGit, gerarSegredoDoWebhook } from "@/casos-de-uso/integracao-git";
import { configurarMetasDeAtendimento } from "@/casos-de-uso/metas";
import { configurarLimitesDeParado } from "@/casos-de-uso/parados";
import {
  apagarWebhookDeSaida,
  criarWebhookDeSaida,
  gerarNovoSegredoDoWebhookDeSaida,
  reenviarEntrega,
} from "@/casos-de-uso/webhooks-de-saida";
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

export async function acaoCriarWebhookDeSaida(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () =>
      criarWebhookDeSaida(contexto(), ator, {
        projetoId: texto(formulario, "projetoId"),
        url: texto(formulario, "url"),
        eventos: formulario.getAll("eventos").map(String),
      }),
    "Webhook de saída cadastrado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoGerarSegredoDoWebhookDeSaida(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => gerarNovoSegredoDoWebhookDeSaida(contexto(), ator, texto(formulario, "webhookId")),
    "Segredo gerado. Atualize-o no sistema que recebe.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoApagarWebhookDeSaida(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => apagarWebhookDeSaida(contexto(), ator, texto(formulario, "webhookId")),
    "Webhook de saída apagado.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoReenviarEntrega(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => reenviarEntrega(contexto(), ator, texto(formulario, "entregaId")),
    "Entrega devolvida à fila.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoConfigurarAutomacao(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  // parâmetros chegam como "parametro:<nome>"
  const parametros = Object.fromEntries(
    [...formulario.entries()]
      .filter(([campo]) => campo.startsWith("parametro:"))
      .map(([campo, valor]) => [campo.slice("parametro:".length), Number(valor)]),
  );
  const estado = await executar(
    () =>
      configurarAutomacao(contexto(), ator, texto(formulario, "projetoId"), texto(formulario, "regra"), {
        ligada: formulario.get("ligada") === "on",
        parametros,
      }),
    "Automação salva.",
  );
  revalidatePath("/", "layout");
  return estado;
}
