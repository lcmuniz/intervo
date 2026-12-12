# 10: Anexos em armazenamento compatível com S3

**What to build:** Um adaptador S3 da interface `Armazenamento`, escolhido por variável de ambiente, guarda os anexos num bucket. O disco segue como padrão e um comando migra os anexos existentes.

Especificação: `.scratch/intervo-v3/spec.md` (história 15; "Anexos em S3").

**Blocked by:** nenhum

**Status:** todo

- [ ] Adaptador S3 implementando `gravar` e `ler`, sem sobrescrever chave existente
- [ ] Escolha do adaptador pela configuração; disco continua padrão
- [ ] Anexos continuam servidos só pela rota que confere o acesso
- [ ] Comando que copia os anexos do disco para o bucket, idempotente
- [ ] Procedimento de backup com a variante de bucket
- [ ] Teste do adaptador contra MinIO local quando disponível
