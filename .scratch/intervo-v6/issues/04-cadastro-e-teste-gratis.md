# 04: Cadastro público e Teste grátis

**What to build:** `CADASTRO_PUBLICO=true` liga `/criar-conta`, que cria Organização, Administrador e usuários de sistema numa transação e já entra. Teste grátis de 14 dias com aviso na tela e por e-mail. Aceite dos Termos de uso gravado.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 6 e 7; "Cadastro público e Teste grátis").

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] `/criar-conta` com 404 sem a variável
- [ ] Limite de tentativas por origem, campo isca, confirmação de e-mail antes do primeiro convite
- [ ] Contagem de dias do teste no topo para o Administrador
- [ ] E-mails 3 dias antes e no fim do teste (job)
- [ ] Organização em teste vencido fica `suspensa`
- [ ] `GLOSSARY.md`: Teste grátis, Suspensa
