# 07: Renomear e cancelar Sprint

**What to build:** O Time renomeia qualquer Sprint não encerrada e cancela uma Sprint planejada que não vai acontecer. Cancelar devolve os Itens ao Backlog dentro do recálculo de status, o que pode tirar a Previsão de Chamados e gera eventos na Linha do tempo. A Sprint cancelada não é apagada: sai das listas ativas e fica num filtro de histórico.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 11 e 12; "Sprint cancelada"). Decisão em aberto em Further Notes.

**Blocked by:** nenhum

**Status:** todo

- [ ] Renomear: nome vazio recusado; Sprint encerrada não é renomeada
- [ ] Cancelar só a partir de `planejada`; ativa ou encerrada é recusada
- [ ] Os Itens voltam ao Backlog no fim da Ordem atual, preservando a ordem relativa entre eles
- [ ] Os Chamados afetados recalculam status e Previsão na mesma transação, com evento na Linha do tempo
- [ ] A numeração das Sprints não é reaproveitada
- [ ] Atualizar `GLOSSARY.md` com Sprint cancelada
