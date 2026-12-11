# 08: Quadro e status Em desenvolvimento e Concluído

**What to build:** O Time vê o Quadro da Sprint ativa, com as colunas fixas A fazer, Em andamento, Em revisão e Concluído, e move Itens entre elas. O Chamado acompanha sozinho: passa a Em desenvolvimento quando algum Item sai de A fazer e a Concluído quando todos os Itens terminam. O negócio vê essas mudanças na página do Chamado e na Linha do tempo, mas não acessa o Quadro.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 50 a 54, 56, 57). ADR: `docs/adr/0001-status-do-chamado-calculado-dos-itens.md`.

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] O Quadro mostra somente os Itens da Sprint ativa do Projeto, agrupados nas quatro colunas fixas
- [ ] Membro do Time move um Item para qualquer coluna, e o Status do item acompanha
- [ ] O Quadro filtra por responsável
- [ ] Projeto sem Sprint ativa mostra o Quadro vazio com uma mensagem clara
- [ ] Chamado com algum Item fora de A fazer aparece como Em desenvolvimento
- [ ] Chamado com todos os Itens não cancelados concluídos aparece como Concluído, sem ação de ninguém
- [ ] Mover um Item de volta rebaixa o Status do chamado de acordo com as regras
- [ ] Cada mudança de Status do chamado gera evento na Linha do tempo
- [ ] Usuário de negócio não acessa o Quadro; testes cobrem a recusa na camada de casos de uso
- [ ] Só é possível mudar o Status do item de Itens que estão na Sprint ativa
