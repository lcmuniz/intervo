"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CredenciaisInvalidas, entrar, sair } from "@/casos-de-uso/acesso";
import { contexto } from "@/servidor/contexto";
import { COOKIE_DA_SESSAO } from "@/servidor/sessao";

export type EstadoDoLogin = { erro: string; email: string };

export async function acaoEntrar(
  _anterior: EstadoDoLogin,
  formulario: FormData,
): Promise<EstadoDoLogin> {
  const email = formulario.get("email");
  const senha = formulario.get("senha");
  if (typeof email !== "string" || typeof senha !== "string" || !email || !senha) {
    return { erro: "Informe e-mail e senha.", email: "" };
  }

  let sessao;
  try {
    sessao = await entrar(contexto(), { email, senha });
  } catch (erro) {
    if (erro instanceof CredenciaisInvalidas) return { erro: erro.message, email };
    throw erro;
  }

  (await cookies()).set(COOKIE_DA_SESSAO, sessao.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: sessao.expiraEm,
  });
  redirect("/");
}

export async function acaoSair() {
  const guardados = await cookies();
  const token = guardados.get(COOKIE_DA_SESSAO)?.value;
  if (token) await sair(contexto(), token);
  guardados.delete(COOKIE_DA_SESSAO);
  redirect("/entrar");
}
