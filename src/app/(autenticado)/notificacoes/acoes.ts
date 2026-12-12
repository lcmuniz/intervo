"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  abrirNotificacao,
  marcarNotificacaoComoLida,
  marcarNotificacaoComoNaoLida,
  marcarTodasComoLidas,
} from "@/casos-de-uso/notificacoes";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

export async function acaoMarcarComoLida(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    marcarNotificacaoComoLida(contexto(), ator, texto(formulario, "notificacaoId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoMarcarComoNaoLida(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() =>
    marcarNotificacaoComoNaoLida(contexto(), ator, texto(formulario, "notificacaoId")),
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoMarcarTodasComoLidas() {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => marcarTodasComoLidas(contexto(), ator),
    "Todas as notificações foram marcadas como lidas.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoAbrirNotificacao(formulario: FormData) {
  const ator = await exigirUsuario();
  const destino = await abrirNotificacao(contexto(), ator, texto(formulario, "notificacaoId"));
  revalidatePath("/", "layout");
  if (destino && destino.startsWith("/")) {
    redirect(destino);
  }
  redirect("/notificacoes");
}
