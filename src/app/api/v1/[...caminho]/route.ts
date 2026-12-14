import { contexto } from "@/servidor/contexto";
import { responderARotaDaApi } from "@/servidor/rotas-da-api";

/** Toda a `/api/v1` passa por aqui; a tabela de rotas fica em `rotas-da-api.ts`. */
const responder = (requisicao: Request) => responderARotaDaApi(contexto(), requisicao);

export { responder as DELETE, responder as GET, responder as PATCH, responder as POST, responder as PUT };
