# 18: Integração com Git

**What to build:** Um webhook por Projeto, com segredo, recebe eventos de pull request. Uma PR aberta que cita um Item move esse Item para Em revisão, e uma PR mergeada move para Concluído, respeitando o recálculo de status do Chamado. Antes disso, os Itens ganham numeração por Projeto, como Chamados e Sprints.

Especificação: `.scratch/intervo-v2/spec.md` (história 23; "Integração com Git"). Decisões em aberto em Further Notes.

**Blocked by:** nenhum

**Status:** done

- [x] Itens com número sequencial por Projeto, com migração que numera os existentes pela data de criação
- [x] Segredo do webhook gerado por Projeto em Configurações, guardado como hash; assinatura verificada em toda chamada
- [x] PR aberta que cita o Item: Em revisão; PR mergeada: Concluído; PR fechada sem merge: nada muda
- [x] Item fora da Sprint ativa ou cancelado é ignorado e registrado no log
- [x] O evento chega como se fosse do autor da PR quando o e-mail bater com um usuário do Time; caso contrário, aparece como "Integração"
- [x] Chamadas repetidas do mesmo evento não aplicam a mudança duas vezes

## Decisões

- Provedores: GitHub (evento `pull_request`, assinatura `X-Hub-Signature-256`) e GitLab (evento `merge_request`, `X-Gitlab-Token`).
- Citação: `I-42` no título ou no corpo da PR, referente ao Item 42 do Projeto do webhook. O número aparece na interface (Quadro, Backlog e página do Item) para o Desenvolvedor copiar.

## Notas da implementação

- `itens.numero` sequencial por Projeto (migração 0028, que numera os Itens existentes pela data de criação). `inserirItem` numera sob a trava do Backlog. O código I-42 aparece no Backlog, nas Sprints, no Quadro e na página do Item.
- Desvio: o segredo fica em claro em `projetos.segredo_do_webhook`, e não como hash. A assinatura do GitHub é um HMAC do corpo com o próprio segredo, e conferi-la exige o segredo. Só o gestor o vê, em Configurações, atrás de "Mostrar segredo".
- Rota `POST /webhooks/git/[projetoId]`, sem sessão; a autenticação é a assinatura (GitHub) ou o token (GitLab). Projeto sem integração responde 404; assinatura errada, 401.
- `src/casos-de-uso/integracao-git.ts`: `lerWebhook` (confere e traduz, sem banco) e `receberWebhookDeGit`. Rascunhos são ignorados; `ready_for_review` conta como aberta. PR aberta não puxa de volta um Item que já está em Em revisão ou Concluído.
- Repetição: a entrega (`X-GitHub-Delivery`, ou `Idempotency-Key`/`X-Gitlab-Event-UUID` no GitLab) fica em `entregas_de_webhook`; se o processamento falha, ela é liberada para o reenvio valer.
- Autor: a pessoa ativa do Time com o mesmo e-mail (o GitLab manda; o GitHub, não) ou o mesmo username do login. Sem correspondência, o usuário "Integração", criado sob demanda como externo e inativo, para não entrar nem aparecer na gestão.
- `mudarStatusDoItem` foi dividido: a checagem de acesso fica nele, e a mudança com recálculo vai para `aplicarStatusDoItem`, que a integração reaproveita.
- Gestor pode gerar um novo segredo ou desligar a integração.
