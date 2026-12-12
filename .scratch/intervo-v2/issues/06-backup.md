# 06: Backup e restauração

**What to build:** Um script de backup que gera, com data no nome, um `pg_dump` em formato custom e um tar da pasta de anexos, com retenção de N cópias, e funciona contra o `docker-compose.prod.yml`. A restauração é documentada no README e ensaiada uma vez.

Especificação: `.scratch/intervo-v2/spec.md` (história 10; "Backup").

**Blocked by:** nenhum

**Status:** done

- [x] `scripts/backup.sh` com diretório de destino e retenção configuráveis (`BACKUP_DIR`, `BACKUP_RETENCAO`)
- [x] Banco e anexos saem no mesmo instante lógico: o dump vem antes do tar, e a ordem fica documentada
- [x] Falha em qualquer etapa termina com código diferente de zero e não apaga backups antigos
- [x] README: como agendar no cron do host e como restaurar banco e anexos
- [x] Ensaio de restauração feito e registrado no ticket (numa pilha de produção isolada, e não no `intervo_exemplo`)

Ensaio (2026-12-12): pilha `docker-compose.prod.yml` isolada com `COMPOSE_PROJECT_NAME=intervo-ensaio`.

- Backups seguidos com `BACKUP_RETENCAO=2`: ficaram só os 2 mais recentes.
- Depois do backup, o nome do Administrador foi alterado, um anexo foi apagado e outro foi criado. A restauração do README trouxe o nome de volta, recuperou o anexo apagado e eliminou o criado depois.
- Com o banco parado, o script saiu com código 1, sem arquivo parcial e sem apagar backups antigos.
- O ensaio revelou que a imagem de produção não compilava (`COPY` de `public/`, pasta inexistente). Corrigido no `Dockerfile`.
- Dois backups no mesmo segundo se sobrescreveriam. Agora o segundo é recusado.
