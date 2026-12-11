import "server-only";
import { notFound } from "next/navigation";
import { obterChamado } from "@/casos-de-uso/chamados";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";

export type ParametrosDoChamado = { params: Promise<{ id: string; chamadoId: string }> };

export async function carregarChamado({ params }: ParametrosDoChamado) {
  const { id, chamadoId } = await params;
  const { usuario, projeto } = await carregarProjeto(id);
  const chamado = await ou404(obterChamado(contexto(), usuario, chamadoId));
  // o endereço precisa ser coerente: o Chamado é deste Projeto
  if (chamado.projetoId !== projeto.id) notFound();
  return { usuario, projeto, chamado };
}
