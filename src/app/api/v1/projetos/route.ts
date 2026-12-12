import { contexto } from "@/servidor/contexto";
import { api } from "@/servidor/rotas-da-api";

export const GET = (requisicao: Request) => api.listarProjetos(contexto(), requisicao);
