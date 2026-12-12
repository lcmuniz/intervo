"use server";

import { pedirRedefinicaoDeSenha } from "@/casos-de-uso/usuarios";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { origemDaRequisicao } from "@/servidor/origem";

export async function acaoPedirRedefinicao(_: EstadoDaAcao, formulario: FormData) {
  return executar(
    async () =>
      pedirRedefinicaoDeSenha(contexto(), {
        email: texto(formulario, "email"),
        origem: await origemDaRequisicao(),
      }),
    "Se houver uma conta com este e-mail, enviamos um link para redefinir a senha.",
  );
}
