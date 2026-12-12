"use server";

import { redirect } from "next/navigation";
import { abrirChamadoExterno } from "@/casos-de-uso/chamado-externo";
import type { TipoDeChamado, Urgencia } from "@/db/esquema";
import { arquivos, type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";

/** Sem login: quem valida tudo é o caso de uso. */
export async function acaoAbrirChamadoExterno(_: EstadoDaAcao, formulario: FormData) {
  let codigo = "";
  const anexos = await arquivos(formulario, "anexos");
  const estado = await executar(async () => {
    ({ codigo } = await abrirChamadoExterno(contexto(), {
      projetoId: texto(formulario, "projetoId"),
      nome: texto(formulario, "nome"),
      email: texto(formulario, "email"),
      titulo: texto(formulario, "titulo"),
      descricao: texto(formulario, "descricao"),
      tipo: texto(formulario, "tipo") as TipoDeChamado,
      urgencia: texto(formulario, "urgencia") as Urgencia,
      anexos,
    }));
  });
  if (estado.erro) return estado;
  redirect(`/acompanhar/${codigo}?novo=1`);
}
