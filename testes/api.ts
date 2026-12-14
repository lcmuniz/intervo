import type { Usuario } from "../src/casos-de-uso/acesso";
import type { Contexto } from "../src/casos-de-uso/contexto";
import { criarTokenDeApi } from "../src/casos-de-uso/tokens-de-api";
import { responderARotaDaApi } from "../src/servidor/rotas-da-api";

/** Chama a API como um cliente faria, passando pelo despachante de `/api/v1`. */
export function clienteDaApi(ctx: Contexto) {
  return {
    async tokenDe(ator: Usuario, escrita = true) {
      return (await criarTokenDeApi(ctx, ator, { nome: "Agente", escrita })).token;
    },
    /** Responde com o status e o corpo JSON já lido. */
    async chamar(token: string, metodo: string, caminho: string, corpo?: unknown) {
      const resposta = await responderARotaDaApi(
        ctx,
        new Request(`http://intervo.teste/api/v1${caminho}`, {
          method: metodo,
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: corpo === undefined ? undefined : JSON.stringify(corpo),
        }),
      );
      return { status: resposta.status, corpo: await resposta.json() };
    },
  };
}
