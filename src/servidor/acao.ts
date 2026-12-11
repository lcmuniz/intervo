import "server-only";
import { ErroDeNegocio } from "@/casos-de-uso/contexto";

export type EstadoDaAcao = { erro?: string; ok?: string };

/**
 * Executa um caso de uso dentro de uma ação de servidor e converte erros de
 * negócio em mensagem para o formulário. Erros inesperados seguem adiante.
 * Chame `redirect` fora daqui, depois de conferir que não houve erro.
 */
export async function executar(
  operacao: () => Promise<unknown>,
  ok?: string,
): Promise<EstadoDaAcao> {
  try {
    await operacao();
    return { ok };
  } catch (erro) {
    if (erro instanceof ErroDeNegocio) return { erro: erro.message };
    throw erro;
  }
}

export const texto = (formulario: FormData, campo: string) => {
  const valor = formulario.get(campo);
  return typeof valor === "string" ? valor : "";
};
