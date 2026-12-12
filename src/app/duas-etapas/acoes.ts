"use server";

import { ErroDeNegocio } from "@/casos-de-uso/contexto";
import { confirmarAtivacao } from "@/casos-de-uso/duas-etapas";
import { texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { usuarioAtual } from "@/servidor/sessao";

export type EstadoDaAtivacao = { erro?: string; codigos?: string[] };

// usuarioAtual, e não exigirUsuario: este é justamente o destino de quem ainda precisa ativar
export async function acaoConfirmarAtivacao(
  _: EstadoDaAtivacao,
  formulario: FormData,
): Promise<EstadoDaAtivacao> {
  const ator = await usuarioAtual();
  if (!ator) return { erro: "Sua sessão terminou. Entre de novo." };
  try {
    return { codigos: await confirmarAtivacao(contexto(), ator, texto(formulario, "codigo")) };
  } catch (erro) {
    if (erro instanceof ErroDeNegocio) return { erro: erro.message };
    throw erro;
  }
}
