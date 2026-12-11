# 07: Sprints, status Planejado e Previsão

**What to build:** O Time cria Sprints com nome e datas, move Itens do Backlog para uma Sprint e de volta, e inicia a Sprint, que se torna a ativa do Projeto. A partir daqui o Status do chamado passa a ser calculado: um Chamado em Em análise com algum Item em Sprint aparece como Planejado, com Previsão igual ao fim da Sprint mais distante de seus Itens. Se todos os Itens voltam ao Backlog, o Chamado volta a Em análise e fica sem Previsão.

Esta fatia constrói a função de derivação de status completa, pura, com todas as regras do ADR, mesmo que Em desenvolvimento e Concluído só fiquem alcançáveis pela interface na fatia do Quadro.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 45 a 48, 55, 58 a 60, 67). ADR: `docs/adr/0001-status-do-chamado-calculado-dos-itens.md`.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] Membro do Time cria Sprint com nome, início e fim; fim anterior ao início é recusado
- [ ] Membro do Time move Itens do Backlog para uma Sprint planejada ou ativa, e de volta
- [ ] Iniciar uma Sprint a torna ativa; iniciar outra enquanto há uma ativa no mesmo Projeto é recusado, e o banco garante essa unicidade
- [ ] A derivação de status é uma função pura, sem acesso a banco, que recebe a situação manual do Chamado e a situação de seus Itens e devolve Status do chamado e Previsão
- [ ] Uma tabela de casos testa a função diretamente: Chamado sem Itens, Itens só no Backlog, algum em Sprint, algum fora de A fazer, todos concluídos, Itens cancelados ignorados, Chamado Aberto e Recusado inalterados
- [ ] Chamado com algum Item em Sprint aparece como Planejado para o negócio e para o Time
- [ ] A Previsão é o fim da Sprint mais distante entre as dos Itens não concluídos e não cancelados; sem Item em Sprint, a página mostra "sem previsão"
- [ ] Retirar todos os Itens da Sprint devolve o Chamado a Em análise, sem Previsão
- [ ] Nenhum caso de uso permite definir manualmente Planejado, Em desenvolvimento ou Concluído
- [ ] Toda mudança no resultado da derivação gera evento na Linha do tempo, na mesma transação que alterou o Item ou a Sprint
- [ ] A página do Chamado mostra a Sprint de cada Item vinculado
