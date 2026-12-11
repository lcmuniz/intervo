# 11: Visão de Sprint do negócio

**What to build:** O Usuário de negócio vê uma página de Sprints do Projeto, própria para ele: a Sprint ativa e as anteriores, cada uma com datas, Progresso da sprint e a lista de Chamados do Projeto contemplados. Não vê o Quadro nem tarefas do Time. Itens sem Chamado contam no percentual, mas não aparecem em detalhe.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 63 a 66).

**Blocked by:** 09

**Status:** done

- [x] Usuário de negócio vê a Sprint ativa do Projeto com nome, início, fim e Progresso da sprint
- [x] O Progresso da sprint é o percentual de Itens concluídos sobre o total de Itens não cancelados da Sprint, incluindo os Itens sem Chamado
- [x] A página lista os Chamados com ao menos um Item na Sprint, cada um com status e link para o Chamado
- [x] Itens sem Chamado não aparecem em lista, título nem contagem separada para o negócio; testes cobrem isso na camada de casos de uso
- [x] Usuário de negócio vê as Sprints encerradas, com os Chamados que tiveram Itens concluídos em cada uma
- [x] Projeto sem Sprint ativa mostra uma mensagem clara
- [x] Sprints apenas planejadas, ainda não iniciadas, não aparecem para o negócio
- [x] O Time também acessa essa página
