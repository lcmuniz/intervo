# 10: Anexos em armazenamento compatível com S3

**What to build:** Um adaptador S3 da interface `Armazenamento`, escolhido por variável de ambiente, guarda os anexos num bucket. O disco segue como padrão e um comando migra os anexos existentes.

Especificação: `.scratch/intervo-v3/spec.md` (história 15; "Anexos em S3").

**Blocked by:** nenhum

**Status:** done

- [x] Adaptador S3 implementando `gravar` e `ler`, sem sobrescrever chave existente
- [x] Escolha do adaptador pela configuração; disco continua padrão
- [x] Anexos continuam servidos só pela rota que confere o acesso
- [x] Comando que copia os anexos do disco para o bucket, idempotente
- [x] Procedimento de backup com a variante de bucket
- [x] Teste do adaptador contra MinIO local quando disponível

## Notas da implementação

- `src/servidor/armazenamento-s3.ts` usa `@aws-sdk/client-s3`. A gravação manda `If-None-Match: *`, e um 412 do bucket vira `AnexoJaExiste`. A chave passa pela mesma conferência de UUID do disco.
- `contexto()` escolhe o bucket quando `ANEXOS_S3_BUCKET` está definida; senão, o disco. As credenciais vêm da cadeia padrão da AWS. Com `ANEXOS_S3_ENDPOINT`, o cliente usa o bucket no caminho da URL (`forcePathStyle`), como pedem os serviços compatíveis.
- A rota `/anexos/[id]` não mudou: ela lê pelo `Armazenamento`, então o bucket nunca aparece para o navegador.
- `scripts/anexos-para-s3.mts` (`pnpm anexos-para-s3`) copia a pasta para o bucket e pula o que já está lá. Ensaiado duas vezes seguidas: 2 copiados, depois 1 copiado e 2 pulados.
- As imagens Docker do MinIO não estão mais disponíveis sem login. O S3 local é o RustFS, no perfil `s3` do `docker-compose.yml`, fora do `pnpm dev`. O teste do adaptador só roda com `ANEXOS_S3_ENDPOINT_DE_TESTE`; sem ela, é pulado.
- `scripts/backup.sh` com `ANEXOS_S3_BUCKET` grava só o dump. O README explica o versionamento ou o espelho do bucket e a restauração sem o `tar`.
