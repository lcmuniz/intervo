import { readdir } from "node:fs/promises";
import path from "node:path";
import { armazenamentoEmDisco } from "../src/servidor/armazenamento";
import { AnexoJaExiste, armazenamentoS3DaConfiguracao } from "../src/servidor/armazenamento-s3";

// Copia os anexos da pasta ANEXOS_DIR para o bucket ANEXOS_S3_BUCKET. Pode rodar quantas vezes
// for preciso: o que já está no bucket é pulado, e nada é apagado do disco. Veja "Anexos" no README.
const s3 = armazenamentoS3DaConfiguracao();
if (!s3) {
  console.error("Defina ANEXOS_S3_BUCKET (e ANEXOS_S3_ENDPOINT, para serviços que não são a AWS).");
  process.exit(1);
}
const pasta = path.resolve(process.env.ANEXOS_DIR ?? "./dados/anexos");
const chaves = (await readdir(pasta)).filter((nome) => /^[0-9a-f-]{36}$/.test(nome));
let copiados = 0;
let jaEstavam = 0;
for (const chave of chaves) {
  try {
    await s3.gravar(chave, await armazenamentoEmDisco.ler(chave));
    copiados++;
  } catch (erro) {
    if (!(erro instanceof AnexoJaExiste)) throw erro;
    jaEstavam++;
  }
}
console.log(`Anexos: ${copiados} copiado(s) para o bucket, ${jaEstavam} já estava(m) lá.`);
