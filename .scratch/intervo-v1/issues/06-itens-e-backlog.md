# 06: Itens e Backlog

**What to build:** O Time transforma Chamados em trabalho técnico. Um membro do Time cria Itens vinculados a um Chamado em Em análise (um Chamado pode ter vários) ou Itens sem Chamado, para dívida técnica. Cada Item tem tipo (história, defeito ou tarefa técnica), responsável opcional e estimativa opcional em pontos. O Backlog do Projeto lista os Itens fora de Sprint, na Ordem definida pelo Administrador. O negócio vê, na página do Chamado, os Itens vinculados a ele.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 35 a 44, 61).

**Blocked by:** 04

**Status:** done

- [x] Membro do Time cria Item vinculado a um Chamado do mesmo Projeto, ou sem Chamado
- [x] Um Chamado aceita vários Itens; um Item pertence a no máximo um Chamado
- [x] Não é possível vincular Item a Chamado Aberto ou Recusado
- [x] Item tem título, descrição, tipo, responsável opcional (membro do Time vinculado ao Projeto) e pontos opcionais
- [x] Item nasce com status A fazer e no Backlog
- [x] O Time vê o Backlog do Projeto na Ordem atual; o Administrador reordena, e o Desenvolvedor não
- [x] Membro do Time cancela um Item; Item cancelado sai do Backlog e não é apagado
- [x] O Item mostra o Chamado de origem com sua Urgência
- [x] A página do Chamado mostra ao negócio os Itens vinculados, com título e status
- [x] Usuário de negócio não acessa o Backlog nem o detalhe de Itens sem Chamado; testes cobrem a recusa
- [x] Vincular ou desvincular um Item gera evento na Linha do tempo do Chamado
