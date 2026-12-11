import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { usuarioDaSessao } from "@/casos-de-uso/acesso";
import { contexto } from "./contexto";

export const COOKIE_DA_SESSAO = "intervo_sessao";

/** Usuário da requisição atual, ou null. Consulta o banco uma vez por requisição. */
export const usuarioAtual = cache(async () => {
  const token = (await cookies()).get(COOKIE_DA_SESSAO)?.value;
  return token ? usuarioDaSessao(contexto(), token) : null;
});

/** Toda página e ação autenticada chama isto: o layout sozinho não protege as rotas filhas. */
export async function exigirUsuario() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  return usuario;
}
