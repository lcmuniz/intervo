"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { entrar } from "@/casos-de-uso/acesso";
import { ErroDeNegocio } from "@/casos-de-uso/contexto";
import { confirmarLoginComCodigo } from "@/casos-de-uso/duas-etapas";
import { entrarNaDemo } from "@/casos-de-uso/demo";
import { type EstadoDaAcao, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { COOKIE_DO_PEDIDO, enderecoDeSaida, iniciarLogin } from "@/servidor/keycloak";
import { origemDaRequisicao } from "@/servidor/origem";
import { encerrarSessao, iniciarSessao, opcoesDoCookie, tokenDaSessaoAtual } from "@/servidor/sessao";

export type EstadoDoLogin = { erro: string; email: string };

export async function acaoEntrar(
  _anterior: EstadoDoLogin,
  formulario: FormData,
): Promise<EstadoDoLogin> {
  const email = formulario.get("email");
  const senha = formulario.get("senha");
  if (typeof email !== "string" || typeof senha !== "string" || !email || !senha) {
    return { erro: "Informe e-mail ou username e a senha.", email: "" };
  }

  let sessao;
  try {
    sessao = await entrar(contexto(), { email, senha, origem: await origemDaRequisicao() });
  } catch (erro) {
    // credenciais erradas, e também a senha recusada com Keycloak ou na demonstração
    if (erro instanceof ErroDeNegocio) return { erro: erro.message, email };
    throw erro;
  }

  await iniciarSessao(sessao);
  redirect(sessao.aguardaCodigo ? "/entrar/codigo" : "/");
}

export async function acaoEntrarPeloKeycloak() {
  let login;
  try {
    login = await iniciarLogin(contexto().urlBase);
  } catch (erro) {
    console.error("Falha ao iniciar o login pelo Keycloak", erro);
    redirect("/entrar?erro=keycloak");
  }
  (await cookies()).set(COOKIE_DO_PEDIDO, login.pedido, { ...opcoesDoCookie(), maxAge: 10 * 60 });
  redirect(login.destino);
}

/** Segunda etapa: o cookie guarda a sessão que aguarda código, trocada aqui pela sessão completa. */
export async function acaoConfirmarCodigo(_: EstadoDaAcao, formulario: FormData): Promise<EstadoDaAcao> {
  let sessao;
  try {
    sessao = await confirmarLoginComCodigo(contexto(), {
      token: await tokenDaSessaoAtual(),
      codigo: texto(formulario, "codigo"),
    });
  } catch (erro) {
    if (erro instanceof ErroDeNegocio) return { erro: erro.message };
    throw erro;
  }
  await iniciarSessao(sessao);
  redirect("/");
}

export async function acaoSair() {
  await encerrarSessao();
  redirect(await enderecoDeSaida(contexto().urlBase));
}

/** Demonstração: o botão do papel abre a sessão da pessoa de exemplo, sem senha. */
export async function acaoEntrarNaDemo(formulario: FormData) {
  const papel = formulario.get("papel");
  await iniciarSessao(await entrarNaDemo(contexto(), typeof papel === "string" ? papel : ""));
  redirect("/");
}
