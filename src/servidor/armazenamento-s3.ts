import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import type { Armazenamento } from "@/casos-de-uso/contexto";

/** A chave já tem um objeto no bucket: anexos nunca são sobrescritos. */
export class AnexoJaExiste extends Error {
  constructor(chave: string) {
    super(`Já existe um anexo com a chave ${chave}.`);
  }
}

export type ConfiguracaoS3 = {
  bucket: string;
  /** Para serviços compatíveis (MinIO, R2, …); vazio usa a AWS. Com endpoint, o bucket vai no caminho da URL. */
  endpoint?: string;
  regiao?: string;
};

/**
 * Anexos num bucket compatível com S3. As credenciais vêm da cadeia padrão da AWS
 * (AWS_ACCESS_KEY_ID e AWS_SECRET_ACCESS_KEY, perfil, papel da instância). O bucket deve
 * ser privado: os anexos saem só pela rota que confere o acesso, nunca por URL do bucket.
 */
export function criarArmazenamentoS3({ bucket, endpoint, regiao }: ConfiguracaoS3): Armazenamento {
  const cliente = new S3Client({
    region: regiao || "us-east-1",
    ...(endpoint && { endpoint, forcePathStyle: true }),
  });
  // a chave é sempre um UUID gerado pelo caso de uso, como no disco
  const conferir = (chave: string) => {
    if (!/^[0-9a-f-]{36}$/.test(chave)) throw new Error("Chave de anexo inválida.");
    return chave;
  };
  return {
    async gravar(chave, dados) {
      try {
        // "If-None-Match: *": o bucket recusa (412) se a chave já existir
        await cliente.send(new PutObjectCommand({ Bucket: bucket, Key: conferir(chave), Body: dados, IfNoneMatch: "*" }));
      } catch (erro) {
        if (erro instanceof S3ServiceException && erro.$metadata.httpStatusCode === 412) throw new AnexoJaExiste(chave);
        throw erro;
      }
    },
    async ler(chave) {
      const resposta = await cliente.send(new GetObjectCommand({ Bucket: bucket, Key: conferir(chave) }));
      return resposta.Body!.transformToByteArray();
    },
    async apagar(chave) {
      // o S3 responde 204 mesmo quando a chave não existe
      await cliente.send(new DeleteObjectCommand({ Bucket: bucket, Key: conferir(chave) }));
    },
  };
}

/** O adaptador S3 se ANEXOS_S3_BUCKET estiver definida; senão, nenhum (vale o disco). */
export function armazenamentoS3DaConfiguracao() {
  const bucket = process.env.ANEXOS_S3_BUCKET?.trim();
  return bucket
    ? criarArmazenamentoS3({ bucket, endpoint: process.env.ANEXOS_S3_ENDPOINT?.trim(), regiao: process.env.ANEXOS_S3_REGIAO?.trim() })
    : null;
}
