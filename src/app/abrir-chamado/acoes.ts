"use server";

import { redirect } from "next/navigation";
import { abrirChamadoExterno } from "@/casos-de-uso/chamado-externo";
import type { TipoDeChamado, Urgencia } from "@/db/esquema";
import { arquivos, type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { origemDaRequisicao } from "@/servidor/origem";
import { provaDoFormulario } from "@/servidor/prova-de-pessoa";

/** Sem login: quem valida tudo é o caso de uso. */
export async function acaoAbrirChamadoExterno(_: EstadoDaAcao, formulario: FormData) {
  let codigo: string | null = null;
  const anexos = await arquivos(formulario, "anexos");
  const estado = await executar(async () => {
    const aberto = await abrirChamadoExterno(contexto(), {
      projetoId: texto(formulario, "projetoId"),
      nome: texto(formulario, "nome"),
      email: texto(formulario, "email"),
      titulo: texto(formulario, "titulo"),
      descricao: texto(formulario, "descricao"),
      tipo: texto(formulario, "tipo") as TipoDeChamado,
      urgencia: texto(formulario, "urgencia") as Urgencia,
      anexos,
      prova: provaDoFormulario(formulario),
      origem: await origemDaRequisicao(),
    });
    codigo = aberto?.codigo ?? null;
  });
  if (estado.erro) return estado;
  // envio descartado como robô: a mesma aparência de sucesso, sem link nenhum
  if (!codigo) return { ok: "Chamado enviado. O link de acompanhamento vai para o seu e-mail." };
  redirect(`/acompanhar/${codigo}?novo=1`);
}
