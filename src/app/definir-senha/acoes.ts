"use server";

import { redirect } from "next/navigation";
import { definirSenhaComToken } from "@/casos-de-uso/usuarios";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";

export async function acaoDefinirSenha(_: EstadoDaAcao, formulario: FormData) {
  const senha = texto(formulario, "senha");
  if (senha !== texto(formulario, "confirmacao")) {
    return { erro: "As duas senhas não são iguais." };
  }
  const estado = await executar(() =>
    definirSenhaComToken(contexto(), { token: texto(formulario, "token"), senha }),
  );
  if (estado.erro) return estado;
  redirect("/entrar?senha=definida");
}
