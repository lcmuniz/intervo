import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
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

export const limitesDeAnexo: LimitesDeAnexo = {
  tamanhoMaximoEmBytes: Number(process.env.ANEXOS_TAMANHO_MAXIMO_MB ?? 10) * 1_000_000,
  tiposAceitos:
    process.env.ANEXOS_TIPOS?.split(",")
      .map((tipo) => tipo.trim())
      .filter(Boolean) ?? TIPOS_PADRAO,
};
