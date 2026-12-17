import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sair, usuarioDaSessao } from "@/casos-de-uso/acesso";
import { contexto } from "./contexto";

const COOKIE_DA_SESSAO = "intervo_sessao";

export const opcoesDoCookie = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" && (process.env.APP_URL?.startsWith("https://") ?? false),
  sameSite: "lax" as const,
  path: "/",
});

export async function iniciarSessao(sessao: { token: string; expiraEm: Date }) {
  (await cookies()).set(COOKIE_DA_SESSAO, sessao.token, { ...opcoesDoCookie(), expires: sessao.expiraEm });
}

export async function encerrarSessao() {
  const cookiesDaRequisicao = await cookies();
  const token = cookiesDaRequisicao.get(COOKIE_DA_SESSAO)?.value;
  if (token) await sair(contexto(), token);
  cookiesDaRequisicao.delete(COOKIE_DA_SESSAO);
}

/** Token da sessão desta requisição, para operações que preservam a sessão em uso. */
export async function tokenDaSessaoAtual() {
  return (await cookies()).get(COOKIE_DA_SESSAO)?.value ?? "";
}

/** Usuário da requisição atual, ou null. Consulta o banco uma vez por requisição. */
export const usuarioAtual = cache(async () => {
  const token = (await cookies()).get(COOKIE_DA_SESSAO)?.value;
  return token ? usuarioDaSessao(contexto(), token) : null;
});

/**
 * Toda página e ação autenticada chama isto: o layout sozinho não protege as rotas filhas.
 * Na Organização suspensa, o Administrador só tem a tela da Assinatura.
 */
export async function exigirUsuario() {
  const usuario = await exigirUsuarioDaAssinatura();
  if (usuario.suspensa) redirect("/assinatura");
  return usuario;
}

/** Como `exigirUsuario`, mas deixa passar o Administrador da Organização suspensa: só a tela da Assinatura e o layout usam. */
export async function exigirUsuarioDaAssinatura() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  return usuario;
}
