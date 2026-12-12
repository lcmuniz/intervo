# 18: Integração com Git

**What to build:** Um webhook por Projeto, com segredo, recebe eventos de pull request. Uma PR aberta que cita um Item move esse Item para Em revisão, e uma PR mergeada move para Concluído, respeitando o recálculo de status do Chamado. Antes disso, os Itens ganham numeração por Projeto, como Chamados e Sprints.

Especificação: `.scratch/intervo-v2/spec.md` (história 23; "Integração com Git"). Decisões em aberto em Further Notes.

**Blocked by:** nenhum

**Status:** todo

- [ ] Itens com número sequencial por Projeto, com migração que numera os existentes pela data de criação
- [ ] Segredo do webhook gerado por Projeto em Configurações, guardado como hash; assinatura verificada em toda chamada
- [ ] PR aberta que cita o Item: Em revisão; PR mergeada: Concluído; PR fechada sem merge: nada muda
- [ ] Item fora da Sprint ativa ou cancelado é ignorado e registrado no log
- [ ] O evento chega como se fosse do autor da PR quando o e-mail bater com um usuário do Time; caso contrário, aparece como "Integração"
- [ ] Chamadas repetidas do mesmo evento não aplicam a mudança duas vezes

## Decisões

- Provedores: GitHub (evento `pull_request`, assinatura `X-Hub-Signature-256`) e GitLab (evento `merge_request`, `X-Gitlab-Token`).
- Citação: `I-42` no título ou no corpo da PR, referente ao Item 42 do Projeto do webhook. O número aparece na interface (Quadro, Backlog e página do Item) para o Desenvolvedor copiar.
