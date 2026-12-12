"use server";

import { revalidatePath } from "next/cache";
import { conferirImportacao, importar } from "@/casos-de-uso/importacao";
import { ErroDeNegocio } from "@/casos-de-uso/contexto";
import { executar } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { lerCsv } from "@/servidor/csv";
import { exigirUsuario } from "@/servidor/sessao";

/** A prévia: nada é gravado. */
export async function acaoConferirImportacao(projetoId: string, conteudo: string) {
  const ator = await exigirUsuario();
  try {
    return { previa: await conferirImportacao(contexto(), ator, projetoId, lerCsv(conteudo)) };
  } catch (erro) {
    if (erro instanceof ErroDeNegocio) return { erro: erro.message };
    throw erro;
  }
}

export async function acaoImportar(projetoId: string, conteudo: string) {
  const ator = await exigirUsuario();
  let criados = 0;
  const estado = await executar(async () => {
    criados = (await importar(contexto(), ator, projetoId, lerCsv(conteudo))).criados;
  });
  revalidatePath("/", "layout");
  return estado.erro ? estado : { ok: `${criados} ${criados === 1 ? "linha importada" : "linhas importadas"}.` };
}
