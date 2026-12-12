import { contexto } from "@/servidor/contexto";
import { api } from "@/servidor/rotas-da-api";

export const POST = async (requisicao: Request, { params }: { params: Promise<{ chamadoId: string }> }) =>
  api.comentar(contexto(), requisicao, (await params).chamadoId);
