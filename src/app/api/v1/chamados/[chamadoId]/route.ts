import { contexto } from "@/servidor/contexto";
import { api } from "@/servidor/rotas-da-api";

export const GET = async (requisicao: Request, { params }: { params: Promise<{ chamadoId: string }> }) =>
  api.obterChamado(contexto(), requisicao, (await params).chamadoId);
