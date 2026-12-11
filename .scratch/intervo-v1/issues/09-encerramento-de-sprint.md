# 09: Encerramento de Sprint

**What to build:** O Time encerra a Sprint ativa. Os Itens não concluídos voltam automaticamente ao Backlog, e o status e a Previsão dos Chamados afetados são recalculados: um Chamado cujos Itens restantes voltaram todos ao Backlog pode deixar de estar Planejado e perder a Previsão. Depois do encerramento, o Projeto fica sem Sprint ativa e outra pode ser iniciada.

Especificação: `.scratch/intervo-v1/spec.md` (história 49).

**Blocked by:** 08

**Status:** done

- [x] Membro do Time encerra a Sprint ativa; só a Sprint ativa pode ser encerrada
- [x] Itens não concluídos voltam ao Backlog; Itens concluídos permanecem associados à Sprint encerrada
- [x] Os Itens devolvidos mantêm o Status do item que tinham
- [x] O status e a Previsão dos Chamados afetados são recalculados na mesma transação, com eventos na Linha do tempo quando mudam
- [x] Depois do encerramento, outra Sprint do Projeto pode ser iniciada
- [x] Sprint encerrada não aceita mais Itens nem pode ser reiniciada
- [x] Um teste cobre o caso de um Chamado com um Item concluído e outro devolvido ao Backlog
