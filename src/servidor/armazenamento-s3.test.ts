import { randomUUID } from "node:crypto";
import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { beforeAll, expect, test } from "vitest";
import { AnexoJaExiste, criarArmazenamentoS3 } from "./armazenamento-s3";

// Roda contra um S3 local quando ANEXOS_S3_ENDPOINT_DE_TESTE está definida, por exemplo com
// `docker compose --profile s3 up -d` e ANEXOS_S3_ENDPOINT_DE_TESTE=http://127.0.0.1:9010
// AWS_ACCESS_KEY_ID=intervo AWS_SECRET_ACCESS_KEY=intervo-s3-local. Sem ela, é pulado.
const endpoint = process.env.ANEXOS_S3_ENDPOINT_DE_TESTE;
const bucket = "intervo-teste";

beforeAll(async () => {
  if (!endpoint) return;
  const cliente = new S3Client({ region: "us-east-1", endpoint, forcePathStyle: true });
  await cliente.send(new CreateBucketCommand({ Bucket: bucket })).catch((erro: { name?: string }) => {
    if (erro.name !== "BucketAlreadyOwnedByYou" && erro.name !== "BucketAlreadyExists") throw erro;
  });
});

test.skipIf(!endpoint)("grava e lê do bucket, sem sobrescrever uma chave existente", async () => {
  const armazenamento = criarArmazenamentoS3({ bucket, endpoint });
  const chave = randomUUID();
  await armazenamento.gravar(chave, new Uint8Array([1, 2, 3]));
  expect(await armazenamento.ler(chave)).toEqual(new Uint8Array([1, 2, 3]));

  await expect(armazenamento.gravar(chave, new Uint8Array([9]))).rejects.toThrow(AnexoJaExiste);
  expect(await armazenamento.ler(chave)).toEqual(new Uint8Array([1, 2, 3]));
  await expect(armazenamento.gravar("../fora", new Uint8Array([1]))).rejects.toThrow("Chave de anexo inválida.");
});
