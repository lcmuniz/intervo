import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { obterProjeto } from "@/casos-de-uso/projetos";
import { contexto } from "./contexto";
import { exigirUsuario } from "./sessao";

/** Sem acesso e inexistente respondem igual: página não encontrada. */
export async function ou404<T>(promessa: Promise<T>): Promise<T> {
  try {
    return await promessa;
  } catch (erro) {
    if (erro instanceof AcessoNegado) notFound();
    throw erro;
  }
}

/** Usuário e Projeto da página atual. Layout e página compartilham a mesma consulta. */
export const carregarProjeto = cache(async (projetoId: string) => {
  const usuario = await exigirUsuario();
  const projeto = await ou404(obterProjeto(contexto(), usuario, projetoId));
  return { usuario, projeto };
});
