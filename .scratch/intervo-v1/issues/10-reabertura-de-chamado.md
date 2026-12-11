# 10: Reabertura de Chamado

**What to build:** O Administrador reabre um Chamado Concluído ou Recusado, que volta a Em análise. Como o status de Concluído é calculado dos Itens, reabrir um Chamado Concluído exige, no mesmo ato, criar um novo Item ou reabrir um Item existente; sem isso o Chamado voltaria a Concluído imediatamente. O negócio pede a Reabertura por Comentário público e vê o resultado na Linha do tempo.

Especificação: `.scratch/intervo-v1/spec.md` (história 27). ADR: `docs/adr/0001-status-do-chamado-calculado-dos-itens.md`.

**Blocked by:** 08

**Status:** done

- [x] Administrador reabre um Chamado Recusado; ele volta a Em análise e o motivo da Recusa anterior permanece na Linha do tempo
- [x] Administrador reabre um Chamado Concluído criando um novo Item ou devolvendo um Item existente a A fazer, na mesma operação
- [x] Reabrir um Chamado Concluído sem criar nem reabrir um Item é recusado
- [x] Depois da Reabertura, o Status do chamado é o que a derivação calcular
- [x] A Reabertura gera evento na Linha do tempo com autor e data
- [x] Desenvolvedor e Usuário de negócio não reabrem; testes cobrem a recusa
- [x] Chamado em qualquer outro status não pode ser reaberto
