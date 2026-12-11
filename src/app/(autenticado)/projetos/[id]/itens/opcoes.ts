import "server-only";
import type { Usuario } from "@/casos-de-uso/acesso";
import { listarChamados } from "@/casos-de-uso/chamados";
import { listarResponsaveisPossiveis } from "@/casos-de-uso/itens";
import { contexto } from "@/servidor/contexto";
import { ou404 } from "@/servidor/projeto";

/** Opções dos campos de escolha do formulário de Item. Quem não é do Time recebe página não encontrada. */
export async function opcoesDoItem(usuario: Usuario, projetoId: string) {
  const responsaveis = await ou404(listarResponsaveisPossiveis(contexto(), usuario, projetoId));
  const chamados = await listarChamados(contexto(), usuario, projetoId, { status: "em_analise" });
  return { responsaveis, chamados };
}
