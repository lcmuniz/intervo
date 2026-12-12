import { contexto } from "@/servidor/contexto";
import { api } from "@/servidor/rotas-da-api";

type Parametros = { params: Promise<{ projetoId: string }> };

export const GET = async (requisicao: Request, { params }: Parametros) =>
  api.listarChamados(contexto(), requisicao, (await params).projetoId);

export const POST = async (requisicao: Request, { params }: Parametros) =>
  api.abrirChamado(contexto(), requisicao, (await params).projetoId);
