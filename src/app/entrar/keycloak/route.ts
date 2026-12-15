import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { entrarPeloKeycloak, IdentidadeRecusada } from "@/casos-de-uso/acesso";
import { contexto } from "@/servidor/contexto";
import { COOKIE_DO_PEDIDO, concluirLogin, usaKeycloak } from "@/servidor/keycloak";
import { iniciarSessao } from "@/servidor/sessao";

/** Volta do Keycloak depois do login. */
export async function GET(requisicao: NextRequest) {
  if (!usaKeycloak()) redirect("/entrar");
  const cookiesDaRequisicao = await cookies();
  const pedido = cookiesDaRequisicao.get(COOKIE_DO_PEDIDO)?.value;
  cookiesDaRequisicao.delete(COOKIE_DO_PEDIDO);

  const ctx = contexto();
  let sessao;
  try {
    sessao = await entrarPeloKeycloak(ctx, await concluirLogin(ctx.urlBase, requisicao.nextUrl.searchParams, pedido));
  } catch (erro) {
    if (erro instanceof IdentidadeRecusada) redirect(`/entrar?erro=${erro.motivo}`);
    console.error("Falha no login pelo Keycloak", erro);
    redirect("/entrar?erro=keycloak");
  }
  await iniciarSessao(sessao);
  redirect(sessao.aguardaCodigo ? "/entrar/codigo" : "/");
}
