import "server-only";
import { headers } from "next/headers";

/**
 * Endereço de quem fez a requisição, para os limites de tentativas. O Next.js não expõe o
 * endereço da conexão: ele só existe atrás de um proxy, e só com `CONFIAR_NO_PROXY=true`.
 * Usa a última entrada do X-Forwarded-For, a que o proxy acrescenta; as anteriores vêm do cliente
 * e podem ser forjadas.
 */
export async function origemDaRequisicao(): Promise<string | undefined> {
  if (process.env.CONFIAR_NO_PROXY !== "true") return undefined;
  const encaminhado = (await headers()).get("x-forwarded-for");
  return encaminhado?.split(",").at(-1)?.trim() || undefined;
}
