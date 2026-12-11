"use server";

import { pedirRedefinicaoDeSenha } from "@/casos-de-uso/usuarios";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";

export async function acaoPedirRedefinicao(_: EstadoDaAcao, formulario: FormData) {
  return executar(
    () => pedirRedefinicaoDeSenha(contexto(), { email: texto(formulario, "email") }),
    "Se houver uma conta com este e-mail, enviamos um link para redefinir a senha.",
  );
}
