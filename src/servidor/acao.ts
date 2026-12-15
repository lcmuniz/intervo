import "server-only";
import { ErroDeNegocio } from "@/casos-de-uso/contexto";

export type EstadoDaAcao = {
  erro?: string;
  ok?: string;
  /** Valor mostrado junto da mensagem de sucesso, com botão de copiar. */
  copiar?: string;
};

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

/**
 * Arquivos de um campo `<input type="file" multiple>`. Um campo deixado em branco
 * chega como um arquivo de zero bytes (com nome vazio ou "undefined", conforme o
 * ambiente), então entradas sem bytes são ignoradas: não há o que anexar nelas.
 */
export async function arquivos(formulario: FormData, campo: string) {
  const enviados = formulario
    .getAll(campo)
    .filter((valor): valor is File => valor instanceof File && valor.size > 0);
  return Promise.all(
    enviados.map(async (arquivo) => ({
      nome: arquivo.name,
      tipo: arquivo.type,
      dados: new Uint8Array(await arquivo.arrayBuffer()),
    })),
  );
}

export const texto = (formulario: FormData, campo: string) => {
  const valor = formulario.get(campo);
  return typeof valor === "string" ? valor : "";
};
