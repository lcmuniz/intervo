# 03: Abertura e listagem de Chamados

**What to build:** O Usuário de negócio abre um Chamado em um Projeto, informando título, descrição, tipo (problema ou funcionalidade) e Urgência (Baixa, Média, Alta). O Chamado nasce Aberto. O Solicitante pode editá-lo enquanto estiver Aberto. Todos os vinculados ao Projeto veem a lista de Chamados, com filtro e busca, e a página de cada Chamado.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 12 a 14, 16, 18 a 20).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Usuário de negócio abre Chamado com título, descrição, tipo e Urgência; todos os campos são obrigatórios e validados no servidor
- [ ] O Chamado nasce com status Aberto e registra o Solicitante e a data
- [ ] O Solicitante edita título, descrição e Urgência enquanto o Chamado está Aberto; outro Usuário de negócio não edita
- [ ] Usuário de negócio vê todos os Chamados do Projeto, não só os seus
- [ ] A lista filtra por status e por tipo, e busca por texto no título e na descrição
- [ ] A página do Chamado mostra campos, Solicitante, data de abertura e status
- [ ] Quem não está vinculado ao Projeto não lista nem abre seus Chamados; testes cobrem a recusa
- [ ] O Time (Administrador e Desenvolvedores do Projeto) também vê a lista e a página do Chamado
