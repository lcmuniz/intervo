"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assinar, cancelarAssinatura, trocarPlano } from "@/casos-de-uso/assinatura";
import { type EstadoDaAcao, executar, texto } from "@/servidor/acao";
import { contexto } from "@/servidor/contexto";
import { exigirUsuarioDaAssinatura } from "@/servidor/sessao";

export async function acaoAssinar(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuarioDaAssinatura();
  let link: string | null = null;
  const estado = await executar(async () => {
    link = await assinar(contexto(), ator, { plano: texto(formulario, "plano"), cpfCnpj: texto(formulario, "cpfCnpj") });
  }, "Assinatura criada. A fatura aparece nesta tela em instantes.");
  // o pagamento é na página do Asaas: o Intervo nunca vê dados de cartão
  if (!estado.erro && link) redirect(link);
  return estado;
}

export async function acaoTrocarPlano(_: EstadoDaAcao, formulario: FormData) {
  const ator = await exigirUsuarioDaAssinatura();
  const estado = await executar(
    () => trocarPlano(contexto(), ator, texto(formulario, "plano")),
    "Plano trocado. O novo valor vale a partir da próxima fatura.",
  );
  revalidatePath("/assinatura");
  return estado;
}

export async function acaoCancelarAssinatura(): Promise<EstadoDaAcao> {
  const ator = await exigirUsuarioDaAssinatura();
  let ate: Date | null = null;
  const estado = await executar(async () => {
    ate = await cancelarAssinatura(contexto(), ator);
  });
  revalidatePath("/", "layout");
  if (estado.erro) return estado;
  return {
    ok: ate
      ? `Assinatura cancelada. O acesso segue até ${(ate as Date).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`
      : "Assinatura cancelada.",
  };
}
