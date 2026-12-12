# 15: Resumo diário por e-mail

**What to build:** `scripts/resumo-diario.mts`, chamado pelo cron do host, envia a cada membro do Time um e-mail com as notificações não lidas criadas desde o último resumo. A preferência fica em Minha conta, ligada por padrão.

Especificação: `.scratch/intervo-v2/spec.md` (história 20; "Resumo diário"). Decisão em aberto em Further Notes.

**Blocked by:** 04

**Status:** todo

- [ ] Preferência `resumo_diario` por usuário, editável em Minha conta
- [ ] Guarda quando foi o último resumo de cada usuário, para não repetir notificações
- [ ] Sem notificação nova, não envia
- [ ] Usuários inativos e Usuários de negócio não recebem
- [ ] Rodar duas vezes seguidas não duplica envios
- [ ] README: como agendar no cron do host
