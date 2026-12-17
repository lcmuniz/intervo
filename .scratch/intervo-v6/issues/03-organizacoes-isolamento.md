# 03: Organizações: isolamento

**What to build:** Toda leitura e alteração restrita à Organização do ator: `exigirAcessoAoProjeto`, listagens de Projetos e usuários, Triagem, `listarVinculaveis`, destinatários de notificação, busca, regra de "ao menos um Administrador ativo", convite e Solicitante externo. Formulário público em `/o/[slug]/abrir-chamado`.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 3 a 5; "Organizações").

**Blocked by:** 02

**Status:** done

- [x] Teste com duas Organizações para cada caso de uso que lê ou altera dados
- [x] Notificações "para os Administradores" só da Organização
- [x] `/o/[slug]/abrir-chamado`; `/abrir-chamado` só com uma Organização na instalação
- [x] Limite de tentativas do formulário externo por Organização
- [x] Keycloak recusado na subida se houver mais de uma Organização
- [x] Jobs usando o usuário de sistema da Organização do Projeto

**Notas da entrega:**

- Porta única: `exigirAcessoAoProjeto` só acha Projeto da Organização do ator; Chamado, Item, anexo, comentário, Sprint, Épico e Webhook de saída chegam por ela.
- `ehAdministradorDoProjeto` e `daOrganizacaoDoProjeto` (em `acesso.ts`) trocam o antigo "Administrador alcança tudo" nas consultas sobre `usuarios`: destinatários de notificação, menções, responsáveis, importação.
- Testes: `isolamento.test.ts` olha cada grupo de casos de uso do Administrador de uma Organização sobre a outra, em vez de um teste de duas Organizações em cada arquivo.
- Pendente para o ticket 04: o link "abra um Chamado sem entrar" da tela de login aponta para `/abrir-chamado`, que dá 404 numa instalação com várias Organizações.
