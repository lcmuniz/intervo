import "server-only";
import type { ProvaDePessoa } from "@/casos-de-uso/chamado-externo";
import { carimbarInstante, lerCarimbo } from "@/casos-de-uso/segredos";

/** Nome do campo isca: escondido de pessoas, preenchido por robôs que preenchem tudo. */
export const CAMPO_ISCA = "site";
export const CAMPO_CARIMBO = "carimbo";

function segredo() {
  const valor = process.env.SEGREDO_DA_APLICACAO;
  if (valor) return valor;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SEGREDO_DA_APLICACAO não definida. Em produção ela é obrigatória.");
  }
  return "segredo-de-desenvolvimento";
}

/** Vai num campo oculto do formulário público, para saber quanto tempo ele levou para ser enviado. */
export const carimboDeAgora = () => carimbarInstante(segredo(), new Date());

export function provaDoFormulario(formulario: FormData): ProvaDePessoa {
  const isca = formulario.get(CAMPO_ISCA);
  const carimbo = formulario.get(CAMPO_CARIMBO);
  return {
    isca: typeof isca === "string" ? isca : "",
    formularioEntregueEm: typeof carimbo === "string" ? lerCarimbo(segredo(), carimbo) : null,
  };
}
