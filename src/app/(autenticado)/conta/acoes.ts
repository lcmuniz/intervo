"use server";

import { revalidatePath } from "next/cache";
import { alterarMeuNome, trocarMinhaSenha } from "@/casos-de-uso/conta";
import { desativarDuasEtapas } from "@/casos-de-uso/duas-etapas";
import { definirResumoDiario } from "@/casos-de-uso/resumo-diario";
import { criarTokenDeApi, revogarTokenDeApi } from "@/casos-de-uso/tokens-de-api";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario, tokenDaSessaoAtual } from "@/servidor/sessao";

export async function acaoAlterarMeuNome(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => alterarMeuNome(contexto(), ator, { nome: texto(formulario, "nome") }),
    "Nome salvo.",
  );
  revalidatePath("/", "layout");
  return estado;
}

export async function acaoTrocarMinhaSenha(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const novaSenha = texto(formulario, "novaSenha");
  if (novaSenha !== texto(formulario, "confirmacao")) {
    return { erro: "As duas senhas novas não são iguais." };
  }
  return executar(
    async () =>
      trocarMinhaSenha(contexto(), ator, {
        senhaAtual: texto(formulario, "senhaAtual"),
        novaSenha,
        tokenDaSessao: await tokenDaSessaoAtual(),
      }),
    "Senha trocada. As suas outras sessões foram encerradas.",
  );
}

export async function acaoDesativarDuasEtapas(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(
    () => desativarDuasEtapas(contexto(), ator, texto(formulario, "codigo")),
    "Verificação em duas etapas desativada.",
  );
  revalidatePath("/conta");
  return estado;
}

export async function acaoDefinirResumoDiario(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const ligado = formulario.get("resumoDiario") === "on";
  const estado = await executar(
    () => definirResumoDiario(contexto(), ator, ligado),
    ligado ? "Resumo diário ligado." : "Resumo diário desligado.",
  );
  revalidatePath("/conta");
  return estado;
}

export async function acaoCriarTokenDeApi(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  let token = "";
  const estado = await executar(async () => {
    token = (await criarTokenDeApi(contexto(), ator, {
      nome: texto(formulario, "nome"),
      escrita: formulario.get("escrita") === "sim",
    })).token;
  });
  revalidatePath("/conta");
  return estado.erro ? estado : { ok: "Token criado. Copie agora, ele não aparece de novo:", copiar: token };
}

export async function acaoRevogarTokenDeApi(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuario();
  const estado = await executar(() => revogarTokenDeApi(contexto(), ator, texto(formulario, "tokenId")), "Token revogado.");
  revalidatePath("/conta");
  return estado;
}
