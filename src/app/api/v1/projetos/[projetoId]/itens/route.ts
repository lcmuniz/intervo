import { contexto } from "@/servidor/contexto";
import { api } from "@/servidor/rotas-da-api";

export const GET = async (requisicao: Request, { params }: { params: Promise<{ projetoId: string }> }) =>
  api.listarItens(contexto(), requisicao, (await params).projetoId);
