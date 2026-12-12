"use server";

import { redirect } from "next/navigation";
import { CredenciaisInvalidas, entrar } from "@/casos-de-uso/acesso";
import { contexto } from "@/servidor/contexto";
import { origemDaRequisicao } from "@/servidor/origem";
import { encerrarSessao, iniciarSessao } from "@/servidor/sessao";

export type EstadoDoLogin = { erro: string; email: string };

export async function acaoEntrar(
  _anterior: EstadoDoLogin,
  formulario: FormData,
): Promise<EstadoDoLogin> {
  const email = formulario.get("email");
  const senha = formulario.get("senha");
  if (typeof email !== "string" || typeof senha !== "string" || !email || !senha) {
    return { erro: "Informe e-mail ou username e a senha.", email: "" };
  }

  let sessao;
  try {
    sessao = await entrar(contexto(), { email, senha, origem: await origemDaRequisicao() });
  } catch (erro) {
    if (erro instanceof CredenciaisInvalidas) return { erro: erro.message, email };
    throw erro;
  }

  await iniciarSessao(sessao);
  redirect("/");
}

export async function acaoSair() {
  await encerrarSessao();
  redirect("/entrar");
}
