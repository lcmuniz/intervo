# 18: Integração com Git

**What to build:** Um webhook por Projeto, com segredo, recebe eventos de pull request. Uma PR aberta que cita um Item move esse Item para Em revisão, e uma PR mergeada move para Concluído, respeitando o recálculo de status do Chamado. Antes disso, os Itens ganham numeração por Projeto, como Chamados e Sprints.

Especificação: `.scratch/intervo-v2/spec.md` (história 23; "Integração com Git"). Decisões em aberto em Further Notes.

**Blocked by:** nenhum

**Status:** done

- [x] Itens com número sequencial por Projeto, com migração que numera os existentes pela data de criação
- [x] Segredo do webhook gerado por Projeto em Configurações; assinatura verificada em toda chamada (o segredo fica em claro, ver o desvio nas notas)
- [x] PR aberta que cita o Item: Em revisão; PR mergeada: Concluído; PR fechada sem merge: nada muda
- [x] Item fora da Sprint ativa ou cancelado é ignorado e registrado no log
- [x] O evento aparece como "Integração", com a PR e o login do autor no detalhe (mudado na revisão, ver notas)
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
- Autor: sempre o usuário "Integração", criado sob demanda como externo e inativo, para não entrar nem aparecer na gestão. O detalhe do evento traz "Pull request #12 de @login". A primeira versão casava login ou e-mail com alguém do Time; a revisão apontou que o payload não prova identidade (dá para forjar a autoria), e a correspondência saiu.
- Revisão: PRs de fork (repositório de origem diferente do de destino) são ignoradas; corpo acima de 1 MiB ou sem Content-Length responde 413 antes da leitura; o status de origem é conferido no próprio UPDATE (`aplicarStatusDoItem` com `vindoDe`), então entregas simultâneas não fazem um Item Concluído voltar.
- `mudarStatusDoItem` foi dividido: a checagem de acesso fica nele, e a mudança com recálculo vai para `aplicarStatusDoItem`, que a integração reaproveita.
- Gestor pode gerar um novo segredo ou desligar a integração.
