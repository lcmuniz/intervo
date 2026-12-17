"use server";

import { redirect } from "next/navigation";
import { criarConta } from "@/casos-de-uso/cadastro";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { origemDaRequisicao } from "@/servidor/origem";
import { provaDoFormulario } from "@/servidor/prova-de-pessoa";
import { iniciarSessao } from "@/servidor/sessao";

export async function acaoCriarConta(_: EstadoDaAcao, formulario: FormData) {
  const senha = texto(formulario, "senha");
  if (senha !== texto(formulario, "confirmacao")) return { erro: "As duas senhas não são iguais." };
  let sessao: Awaited<ReturnType<typeof criarConta>> = null;
  const estado = await executar(async () => {
    sessao = await criarConta(contexto(), {
      organizacao: texto(formulario, "organizacao"),
      nome: texto(formulario, "nome"),
      email: texto(formulario, "email"),
      senha,
      aceitouOsTermos: formulario.get("termos") === "sim",
      prova: provaDoFormulario(formulario),
      origem: await origemDaRequisicao(),
    });
  });
  if (estado.erro) return estado;
  // envio descartado como robô: a mesma aparência de sucesso, sem conta nenhuma
  if (!sessao) return { ok: "Conta criada. Confira o seu e-mail." };
  await iniciarSessao(sessao);
  redirect("/");
}
