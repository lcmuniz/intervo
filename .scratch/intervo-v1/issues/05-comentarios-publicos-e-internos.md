# 05: Comentários públicos e internos

**What to build:** Qualquer pessoa vinculada ao Projeto comenta em um Chamado. O Time pode marcar um comentário como Comentário interno, visível apenas ao Time. O Usuário de negócio nunca vê Comentários internos nem qualquer sinal de que existem. É por Comentário público que o Administrador pede mais informações ao Solicitante durante a Triagem.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 25, 29 a 33).

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Usuário de negócio publica Comentário público em qualquer Chamado do seu Projeto
- [ ] Membro do Time publica Comentário público ou Comentário interno; o padrão é público, e o interno exige marcação explícita
- [ ] Usuário de negócio não consegue criar Comentário interno, mesmo forçando a requisição
- [ ] Nenhuma leitura feita por um Usuário de negócio devolve Comentário interno, nem contagem que o denuncie; testes cobrem isso na camada de casos de uso
- [ ] Comentários aparecem na página do Chamado em ordem cronológica, com autor e data; os internos ficam visualmente distintos para o Time
- [ ] Comentar não altera o status do Chamado
- [ ] Quem não está vinculado ao Projeto não comenta nem lê comentários
