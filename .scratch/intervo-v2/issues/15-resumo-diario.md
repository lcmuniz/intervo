# 15: Resumo diário por e-mail

**What to build:** `scripts/resumo-diario.mts`, chamado pelo cron do host, envia a cada membro do Time um e-mail com as notificações não lidas criadas desde o último resumo. A preferência fica em Minha conta, ligada por padrão.

Especificação: `.scratch/intervo-v2/spec.md` (história 20; "Resumo diário"). Decisão em aberto em Further Notes.

**Blocked by:** 04

**Status:** done

- [x] Preferência `resumo_diario` por usuário, editável em Minha conta
- [x] Guarda quando foi o último resumo de cada usuário, para não repetir notificações
- [x] Sem notificação nova, não envia
- [x] Usuários inativos e Usuários de negócio não recebem
- [x] Rodar duas vezes seguidas não duplica envios
- [x] README: como agendar no cron do host

## Notas da implementação

- Decisão: todo o Time recebe (Administrador, Gerente e Desenvolvedor); o README sugere o cron às 7h.
- Colunas `usuarios.resumo_diario` (padrão ligado) e `usuarios.ultimo_resumo_ate` (migração 0027). O marco guarda a criação da notificação mais recente incluída, e não o horário do envio, para não perder notificações gravadas durante a rodada. Se o e-mail falha, o marco não avança.
- `src/casos-de-uso/resumo-diario.ts`: `enviarResumosDiarios`, `definirResumoDiario` e `obterResumoDiario`. O e-mail lista as 20 mais recentes e diz quantas ficaram de fora.
- `scripts/resumo-diario.mts` reaproveita `contexto()` do servidor; roda com `tsx --conditions=react-server` para o `server-only` não barrar o import fora do Next. `pnpm resumo-diario` em desenvolvimento.
- Minha conta ganhou a seção "Resumo diário", só para o Time.
