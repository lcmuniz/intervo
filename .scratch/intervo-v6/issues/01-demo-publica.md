# 01: Demo pública

**What to build:** `MODO_DEMO=true` liga a demo: login por botão para cada pessoa de exemplo, faixa de aviso, e-mail descartado, Webhooks de saída e Integração com Git desligados, convites, senha, duas etapas e Tokens de API recusados. Instalação `intervo-demo` no Dokploy com reset diário às 04:00.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 1 e 2; "Demo pública").

**Blocked by:** nenhum

**Status:** done

- [x] Botões "Entrar como ..." no login em modo demo; e-mail, senha, "esqueci a senha" e Keycloak escondidos
- [x] Faixa "Demonstração: os dados voltam ao início todo dia às 4h"
- [x] `Correio` descartando e-mails; Webhooks de saída e Integração com Git desligados
- [x] Convite, troca de senha, duas etapas e Tokens de API recusados no caso de uso, não só escondidos
- [x] Anexos limitados a 1 MB
- [x] Teste E2E com `MODO_DEMO=true`
- [x] Compose `intervo-demo` no Dokploy e agendamento do reset (ação externa: confirmar com o usuário antes)

## Notas da implementação

- `src/casos-de-uso/demo.ts`: `pessoasDaDemo` (a primeira pessoa ativa de cada papel, pelo nome), `entrarNaDemo` (abre a sessão sem senha nem código; fora da demonstração dá 404) e `exigirForaDaDemo`.
- A senha cai em `exigirLoginPorSenha`, que já protegia todos os caminhos de senha para o Keycloak: login, troca, redefinição e definição.
- Também ficaram desligados na demonstração editar, desativar e reativar usuários: um visitante desativando a pessoa de exemplo tiraria o botão do papel dos outros até o reinício.
- `receberWebhookDeGit` responde 404 na demonstração, como a um Projeto sem integração, em vez de erro.
- `acaoEntrar` passou a mostrar qualquer `ErroDeNegocio` na tela; antes a recusa por Keycloak virava erro 500.
- O reinício diário é `docker restart` do contêiner `app`, e não rodar o script com a aplicação de pé: o script apaga o banco com `DROP DATABASE ... WITH (FORCE)`, que derruba as conexões abertas da aplicação.
- E2E à parte (`playwright.demo.config.ts`, `e2e-demo/`, `pnpm e2e:demo`), porque precisa de outro servidor com `MODO_DEMO`.
- Faixa de aviso dentro do conteúdo das telas autenticadas e no login; telas estáticas (como "esqueci a senha") não a mostram, porque `MODO_DEMO` é lido em tempo de execução.
- No ar em https://intervo.demo.eficaztech.cloud (compose `intervo-demo` no Dokploy, appName `compose-index-open-source-feed-yrdb4g`). Reinício diário pelo agendamento `intervo-demo-reinicio`, às 4h de Brasília, com `docker restart` do contêiner `app`.
