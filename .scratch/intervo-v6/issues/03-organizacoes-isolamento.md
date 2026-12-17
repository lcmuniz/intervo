# 03: Organizações: isolamento

**What to build:** Toda leitura e alteração restrita à Organização do ator: `exigirAcessoAoProjeto`, listagens de Projetos e usuários, Triagem, `listarVinculaveis`, destinatários de notificação, busca, regra de "ao menos um Administrador ativo", convite e Solicitante externo. Formulário público em `/o/[slug]/abrir-chamado`.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 3 a 5; "Organizações").

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Teste com duas Organizações para cada caso de uso que lê ou altera dados
- [ ] Notificações "para os Administradores" só da Organização
- [ ] `/o/[slug]/abrir-chamado`; `/abrir-chamado` só com uma Organização na instalação
- [ ] Limite de tentativas do formulário externo por Organização
- [ ] Keycloak recusado na subida se houver mais de uma Organização
- [ ] Jobs usando o usuário de sistema da Organização do Projeto
