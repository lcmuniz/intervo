import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Armazenamento, LimitesDeAnexo } from "@/casos-de-uso/contexto";

// Fora da pasta pública: nenhum anexo é servido sem passar pela rota que confere o acesso.
// A pasta vem da configuração, então os acessos a disco abaixo levam turbopackIgnore:
// sem isso o build tentaria empacotar o projeto inteiro junto com o servidor.
const pasta = path.resolve(/* turbopackIgnore: true */ process.env.ANEXOS_DIR ?? "./dados/anexos");

/** A chave é sempre um UUID gerado pelo caso de uso; conferir aqui impede qualquer caminho para fora da pasta. */
function caminho(chave: string) {
  if (!/^[0-9a-f-]{36}$/.test(chave)) throw new Error("Chave de anexo inválida.");
  return path.join(/* turbopackIgnore: true */ pasta, chave);
}

export const armazenamentoEmDisco: Armazenamento = {
  async gravar(chave, dados) {
    await mkdir(/* turbopackIgnore: true */ pasta, { recursive: true });
    // "wx": nunca sobrescreve um arquivo existente
    await writeFile(/* turbopackIgnore: true */ caminho(chave), dados, { flag: "wx" });
  },
  async ler(chave) {
    return readFile(/* turbopackIgnore: true */ caminho(chave));
  },
  async apagar(chave) {
    await rm(/* turbopackIgnore: true */ caminho(chave), { force: true });
  },
};

const TIPOS_PADRAO = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

// O teto acompanha `experimental.serverActions.bodySizeLimit` em next.config.ts (60 MB para até 5 arquivos):
// acima dele o Next recusaria o envio antes de a aplicação poder explicar o motivo.
const TETO_EM_MB = 10;

function tamanhoMaximoEmMb() {
  const configurado = process.env.ANEXOS_TAMANHO_MAXIMO_MB;
  if (configurado === undefined) return TETO_EM_MB;
  const valor = Number(configurado);
  // um valor malformado viraria NaN e desligaria o limite sem ninguém perceber
  if (configurado.trim() === "" || !Number.isFinite(valor) || valor <= 0 || valor > TETO_EM_MB) {
    throw new Error(
      `ANEXOS_TAMANHO_MAXIMO_MB inválido: "${configurado}". Use um número maior que 0 e até ${TETO_EM_MB}.`,
    );
  }
  return valor;
}

export const limitesDeAnexo: LimitesDeAnexo = {
  tamanhoMaximoEmBytes: tamanhoMaximoEmMb() * 1_000_000,
  tiposAceitos:
    process.env.ANEXOS_TIPOS?.split(",")
      .map((tipo) => tipo.trim())
      .filter(Boolean) ?? TIPOS_PADRAO,
};
