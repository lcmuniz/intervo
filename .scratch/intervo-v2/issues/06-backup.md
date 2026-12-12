# 06: Backup e restauração

**What to build:** Um script de backup que gera, com data no nome, um `pg_dump` em formato custom e um tar da pasta de anexos, com retenção de N cópias, e funciona contra o `docker-compose.prod.yml`. A restauração é documentada no README e ensaiada uma vez.

Especificação: `.scratch/intervo-v2/spec.md` (história 10; "Backup").

**Blocked by:** nenhum

**Status:** todo

- [ ] `scripts/backup.sh` com diretório de destino e retenção configuráveis (`BACKUP_DIR`, `BACKUP_RETENCAO`)
- [ ] Banco e anexos saem no mesmo instante lógico: o dump vem antes do tar, e a ordem fica documentada
- [ ] Falha em qualquer etapa termina com código diferente de zero e não apaga backups antigos
- [ ] README: como agendar no cron do host e como restaurar banco e anexos
- [ ] Ensaio de restauração feito contra o banco `intervo_exemplo` e registrado no ticket
