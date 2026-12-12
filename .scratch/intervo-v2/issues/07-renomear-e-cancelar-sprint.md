# 07: Renomear e cancelar Sprint

**What to build:** O Time renomeia qualquer Sprint não encerrada e cancela uma Sprint planejada que não vai acontecer. Cancelar devolve os Itens ao Backlog dentro do recálculo de status, o que pode tirar a Previsão de Chamados e gera eventos na Linha do tempo. A Sprint cancelada não é apagada: sai das listas ativas e fica num filtro de histórico.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 11 e 12; "Sprint cancelada"). Decisão em aberto em Further Notes.

**Blocked by:** nenhum

**Status:** done

- [x] Renomear: nome vazio recusado; Sprint encerrada não é renomeada
- [x] Cancelar só a partir de `planejada`; ativa ou encerrada é recusada
- [x] Os Itens voltam ao Backlog com a Ordem que tinham, como no encerramento (ver notas)
- [x] Os Chamados afetados recalculam status e Previsão na mesma transação, com evento na Linha do tempo
- [x] A numeração das Sprints não é reaproveitada
- [x] Atualizar `GLOSSARY.md` com Sprint cancelada

## Notas da implementação

- Nova situação `cancelada` no enum `situacao_da_sprint` (migração `0020`). Encerrada e cancelada são tratadas juntas como "fechadas": não recebem Itens, não mudam de nome nem de datas.
- `renomearSprint` e `cancelarSprint` em `src/casos-de-uso/sprints.ts`. Cancelar usa `comRecalculo` com a trava exclusiva da Sprint, como o encerramento. Itens cancelados ficam na Sprint cancelada.
- Os Itens devolvidos mantêm a Ordem que tinham, em vez de irem para o fim. É o mesmo comportamento do encerramento, e a Ordem já é a posição deles no Backlog.
- A Sprint cancelada conta para o número da próxima, mas a sugestão de datas parte do fim da última Sprint não cancelada.
- A página de Sprints mostra as canceladas num bloco recolhido "Sprints canceladas". O Backlog só oferece Sprints planejadas ou ativas, e o Progresso ignora as canceladas.
