import "server-only";
import type { Usuario } from "@/casos-de-uso/acesso";
import { listarChamados } from "@/casos-de-uso/chamados";
import { listarEpicos } from "@/casos-de-uso/epicos";
import { listarResponsaveisPossiveis } from "@/casos-de-uso/itens";
import { contexto } from "@/servidor/contexto";
import { ou404 } from "@/servidor/projeto";

/** Opções dos campos de escolha do formulário de Item. Quem não é do Time recebe página não encontrada. */
export async function opcoesDoItem(usuario: Usuario, projetoId: string) {
  const responsaveis = await ou404(listarResponsaveisPossiveis(contexto(), usuario, projetoId));
  // todo Chamado Em análise na Triagem recebe Itens, mesmo depois que os primeiros o levaram adiante;
  // Concluído fica de fora (volta pela Reabertura), igual à regra de quem pode receber Itens
  const chamados = await listarChamados(contexto(), usuario, projetoId, {
    status: ["em_analise", "planejado", "em_desenvolvimento", "em_homologacao"],
  });
  // Épico encerrado não recebe Itens; o atual de um Item entra à parte, na página dele
  const epicos = (await listarEpicos(contexto(), usuario, projetoId)).filter((epico) => !epico.encerrado);
  return { responsaveis, chamados, epicos };
}
