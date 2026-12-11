# 09: Encerramento de Sprint

**What to build:** O Time encerra a Sprint ativa. Os Itens não concluídos voltam automaticamente ao Backlog, e o status e a Previsão dos Chamados afetados são recalculados: um Chamado cujos Itens restantes voltaram todos ao Backlog pode deixar de estar Planejado e perder a Previsão. Depois do encerramento, o Projeto fica sem Sprint ativa e outra pode ser iniciada.

Especificação: `.scratch/intervo-v1/spec.md` (história 49).

**Blocked by:** 08

**Status:** ready-for-agent

- [ ] Membro do Time encerra a Sprint ativa; só a Sprint ativa pode ser encerrada
- [ ] Itens não concluídos voltam ao Backlog; Itens concluídos permanecem associados à Sprint encerrada
- [ ] Os Itens devolvidos mantêm o Status do item que tinham
- [ ] O status e a Previsão dos Chamados afetados são recalculados na mesma transação, com eventos na Linha do tempo quando mudam
- [ ] Depois do encerramento, outra Sprint do Projeto pode ser iniciada
- [ ] Sprint encerrada não aceita mais Itens nem pode ser reiniciada
- [ ] Um teste cobre o caso de um Chamado com um Item concluído e outro devolvido ao Backlog
