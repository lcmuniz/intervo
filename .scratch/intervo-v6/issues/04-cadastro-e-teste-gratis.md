# 04: Cadastro público e Teste grátis

**What to build:** `CADASTRO_PUBLICO=true` liga `/criar-conta`, que cria Organização, Administrador e usuários de sistema numa transação e já entra. Teste grátis de 14 dias com aviso na tela e por e-mail. Aceite dos Termos de uso gravado.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 6 e 7; "Cadastro público e Teste grátis").

**Blocked by:** 03

**Status:** done

- [x] `/criar-conta` com 404 sem a variável
- [x] Limite de tentativas por origem, campo isca, confirmação de e-mail antes do primeiro convite
- [x] Contagem de dias do teste no topo para o Administrador
- [x] E-mails 3 dias antes e no fim do teste (job)
- [x] Organização em teste vencido fica `suspensa`
- [x] `GLOSSARY.md`: Teste grátis, Suspensa

**Notas da entrega:**

- `criarConta` (`cadastro.ts`): Organização `teste` com `testeAte` em 14 dias, aceite dos Termos com data e versão (`VERSAO_DOS_TERMOS`), Administrador e sessão. Limite por origem reaproveita `loginPorOrigem`, com chave `cadastro:origem:*`.
- Confirmação de e-mail por link assinado com a chave da aplicação (`/confirmar-email`), sem tabela nem validade. O convite só barra Organização `teste` sem confirmação.
- Usuários de sistema continuam criados na primeira vez que o job precisa deles, por Organização (ticket 02), e não no cadastro.
- `scripts/teste-gratis.mts` (cron de hora em hora): aviso de 3 dias e, no vencimento, `suspensa` e aviso de fim. O que a suspensão bloqueia fica para o ticket 06.
- Aviso na tela sem botão "Assinar": a tela da Assinatura chega no ticket 06.
- Os Termos de uso apontam para `https://www.eficaztech.com/intervo/termos/`, que só existe depois do ticket 08.
- E2E roda com `CADASTRO_PUBLICO=true`; os percursos do formulário público usam `/o/minha-organizacao/abrir-chamado`.
